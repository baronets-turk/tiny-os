//! The kernel of our OS for the OnePlus 5.
//!
//! Boot path: the bootloader jumps to `_head` in `boot.S` (the arm64 Image header),
//! which clears memory, sets up a stack and the exception vectors, then calls [`kmain`].
#![no_std]
#![no_main]

mod cpu;
mod exception;
mod report;

core::arch::global_asm!(include_str!("boot.S"));

#[unsafe(no_mangle)]
extern "C" fn kmain(dtb: usize, el: u64) -> ! {
    report::boot(dtb, el)
}

#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    report::panic()
}
