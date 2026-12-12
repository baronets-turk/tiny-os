//! A log that survives a restart, in the format Linux's "ramoops" understands.
//!
//! Android reserves a piece of RAM for crash logs. RAM keeps its contents through a
//! warm restart, so when Android boots again Linux finds the previous text there and
//! shows it as `/sys/fs/pstore/console-ramoops-0`. If we write our log into that zone
//! in the same format, Android hands it to us after our OS restarts the phone.
//!
//! Format (Linux `fs/pstore/ram_core.c`): a 12-byte header, then a ring of text.
//! - `sig: u32`: `0x43474244` ("DBGC"); anything else and Linux wipes the zone.
//! - `start: u32`: where the next byte goes (wraps around to 0).
//! - `size: u32`: how many bytes of the ring hold text (grows up to the ring's length).
//!
//! Linux reads the ring from `start` to `size`, then from 0 to `start`: oldest text first.
#![cfg_attr(not(test), no_std)]

use core::fmt;
use core::ptr::write_volatile;

/// The header's signature for the console zone: "DBGC" read as a little-endian u32.
pub const SIGNATURE: u32 = 0x4347_4244;

/// Size of the header in front of the ring.
pub const HEADER_SIZE: usize = 12;

/// How the ramoops area is split into zones, as the OnePlus 5's kernel (4.4) does it:
/// crash-dump records first, then console, ftrace, pmsg and OnePlus's device-info zone.
#[derive(Clone, Copy, Debug)]
pub struct Layout {
    /// Physical start of the whole area.
    pub base: usize,
    /// Length of the whole area.
    pub size: usize,
    /// Length of the console zone.
    pub console_size: usize,
    /// Length of the ftrace zone.
    pub ftrace_size: usize,
    /// Length of the pmsg zone.
    pub pmsg_size: usize,
    /// Length of OnePlus's device-info zone.
    pub device_info_size: usize,
}

impl Layout {
    /// Physical address of the console zone: right after the crash-dump records.
    pub const fn console_base(&self) -> usize {
        let dumps = self.size - self.console_size - self.ftrace_size - self.pmsg_size - self.device_info_size;
        self.base + dumps
    }
}

/// Bytes the log can be written into.
pub trait Memory {
    /// Total length in bytes, header included.
    fn len(&self) -> usize;

    /// Whether there is no room at all.
    fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Stores one byte at `offset`.
    fn write_u8(&mut self, offset: usize, value: u8);

    /// Stores a little-endian u32 at `offset`, a multiple of 4.
    fn write_u32(&mut self, offset: usize, value: u32);
}

/// RAM at a fixed physical address, written with volatile stores so none is skipped.
pub struct PhysMemory {
    base: usize,
    len: usize,
}

impl PhysMemory {
    /// Names `len` bytes of RAM starting at `base`.
    ///
    /// # Safety
    /// The range must be RAM that nothing else uses, and `base` a multiple of 4.
    pub const unsafe fn new(base: usize, len: usize) -> Self {
        Self { base, len }
    }
}

impl Memory for PhysMemory {
    fn len(&self) -> usize {
        self.len
    }

    fn write_u8(&mut self, offset: usize, value: u8) {
        assert!(offset < self.len);
        unsafe { write_volatile((self.base + offset) as *mut u8, value) }
    }

    fn write_u32(&mut self, offset: usize, value: u32) {
        assert!(offset + 4 <= self.len && offset.is_multiple_of(4));
        unsafe { write_volatile((self.base + offset) as *mut u32, value.to_le()) }
    }
}

/// The console zone, as a writer: everything written lands in the ring.
pub struct ConsoleZone<M: Memory> {
    mem: M,
    start: usize,
    size: usize,
}

impl<M: Memory> ConsoleZone<M> {
    /// Starts an empty log in `mem`, replacing whatever was there.
    pub fn new(mem: M) -> Self {
        assert!(mem.len() > HEADER_SIZE, "zone too small");
        let mut zone = Self {
            mem,
            start: 0,
            size: 0,
        };
        zone.write_header();
        zone
    }

    /// Room for text, in bytes.
    pub fn capacity(&self) -> usize {
        self.mem.len() - HEADER_SIZE
    }

    /// Appends `bytes`; when the ring is full, the oldest text is overwritten.
    pub fn write(&mut self, bytes: &[u8]) {
        let capacity = self.capacity();
        for &b in bytes {
            self.mem.write_u8(HEADER_SIZE + self.start, b);
            self.start = (self.start + 1) % capacity;
            self.size = (self.size + 1).min(capacity);
        }
        self.write_header();
    }

    fn write_header(&mut self) {
        self.mem.write_u32(0, SIGNATURE);
        self.mem.write_u32(4, self.start as u32);
        self.mem.write_u32(8, self.size as u32);
    }
}

impl<M: Memory> fmt::Write for ConsoleZone<M> {
    fn write_str(&mut self, s: &str) -> fmt::Result {
        self.write(s.as_bytes());
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fmt::Write;

    impl Memory for Vec<u8> {
        fn len(&self) -> usize {
            <[u8]>::len(self)
        }

        fn write_u8(&mut self, offset: usize, value: u8) {
            self[offset] = value;
        }

        fn write_u32(&mut self, offset: usize, value: u32) {
            self[offset..offset + 4].copy_from_slice(&value.to_le_bytes());
        }
    }

    fn u32_at(b: &[u8], o: usize) -> usize {
        u32::from_le_bytes(b[o..o + 4].try_into().unwrap()) as usize
    }

    fn read_like_linux(zone: &[u8]) -> Option<Vec<u8>> {
        if u32_at(zone, 0) as u32 != SIGNATURE {
            return None;
        }
        let (start, size) = (u32_at(zone, 4), u32_at(zone, 8));
        let ring = &zone[HEADER_SIZE..];
        if size > ring.len() || start > size {
            return None;
        }
        let mut out = ring[start..size].to_vec();
        out.extend_from_slice(&ring[..start]);
        Some(out)
    }

    #[test]
    fn signature_spells_dbgc() {
        assert_eq!(&SIGNATURE.to_le_bytes(), b"DBGC");
    }

    #[test]
    fn a_fresh_zone_is_valid_and_empty() {
        let zone = ConsoleZone::new(vec![0xFF; 64]);
        assert_eq!(read_like_linux(&zone.mem).unwrap(), b"");
    }

    #[test]
    fn linux_reads_back_what_we_wrote() {
        let mut zone = ConsoleZone::new(vec![0; 64]);
        writeln!(zone, "el={}", 1).unwrap();
        zone.write(b"dtb=0x83200000\n");
        assert_eq!(read_like_linux(&zone.mem).unwrap(), b"el=1\ndtb=0x83200000\n");
    }

    #[test]
    fn a_full_ring_keeps_the_newest_text_in_order() {
        let mut zone = ConsoleZone::new(vec![0; HEADER_SIZE + 8]);
        zone.write(b"0123456789AB");
        assert_eq!(read_like_linux(&zone.mem).unwrap(), b"456789AB");
        assert_eq!(u32_at(&zone.mem, 8), 8);
    }

    #[test]
    fn oneplus_console_zone_address() {
        let layout = Layout {
            base: 0xAC00_0000,
            size: 0x20_0000,
            console_size: 0x4_0000,
            ftrace_size: 0x1000,
            pmsg_size: 0x4_0000,
            device_info_size: 0x1000,
        };
        assert_eq!(layout.console_base(), 0xAC17_E000);
    }
}
