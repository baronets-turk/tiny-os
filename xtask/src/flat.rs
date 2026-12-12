//! Turns the linked ELF kernel into a flat binary: the exact bytes that sit in RAM from
//! the load address on, which is what the bootloader copies and jumps into.

use object::{Object, ObjectSegment};
use std::error::Error;

/// Lays out the loadable segments of `elf` as they will sit in memory from `load_addr` on.
///
/// Zero-filled data (`.bss`, the stack) is not stored: the kernel clears it at start.
pub fn from_elf(elf: &[u8], load_addr: u64) -> Result<Vec<u8>, Box<dyn Error>> {
    let file = object::File::parse(elf)?;
    let mut out = Vec::new();
    for segment in file.segments() {
        let data = segment.data()?;
        if data.is_empty() {
            continue;
        }
        let addr = segment.address();
        if addr < load_addr {
            return Err(format!("segment at {addr:#x} is below the load address {load_addr:#x}").into());
        }
        let start = (addr - load_addr) as usize;
        let end = start + data.len();
        if out.len() < end {
            out.resize(end, 0);
        }
        out[start..end].copy_from_slice(data);
    }
    if out.is_empty() {
        return Err("the ELF has no loadable data".into());
    }
    Ok(out)
}
