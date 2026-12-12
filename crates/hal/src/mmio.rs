//! Memory-mapped registers: hardware that looks like memory at a fixed address.

use core::ptr::{read_volatile, write_volatile};

/// One 32-bit hardware register at a fixed physical address.
///
/// Every access is volatile: the compiler may not skip, merge or reorder it,
/// because reading or writing a register can have side effects on the device.
#[derive(Clone, Copy, Debug)]
pub struct Reg32 {
    addr: usize,
}

impl Reg32 {
    /// Names the register at `addr`.
    ///
    /// # Safety
    /// `addr` must be a 4-byte aligned register that is safe to read, and safe to write
    /// whenever [`Reg32::write`] is called on it.
    pub const unsafe fn new(addr: usize) -> Self {
        Self { addr }
    }

    /// The register's physical address.
    pub const fn addr(&self) -> usize {
        self.addr
    }

    /// Reads the register.
    pub fn read(&self) -> u32 {
        unsafe { read_volatile(self.addr as *const u32) }
    }

    /// Writes `value` to the register.
    pub fn write(&self, value: u32) {
        unsafe { write_volatile(self.addr as *mut u32, value) }
    }
}
