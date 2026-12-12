//! The kernel of our OS for the OnePlus 5.
//!
//! Boot path: the bootloader jumps to `_head` in `boot.S` (the arm64 Image header),
//! which clears memory, sets up a stack and the exception vectors, then calls [`kmain`].
//! We log what we see, show it on screen, then ask the firmware to restart the phone,
//! so Android can hand our log to the Mac.
#![no_std]
#![no_main]

mod exception;
mod facts;
mod log;
mod report;

use aarch64::{counter, psci};

core::arch::global_asm!(include_str!("boot.S"));

/// How long a report stays on screen before the restart.
pub const SHOW_MS: u64 = 3000;

#[unsafe(no_mangle)]
extern "C" fn kmain(dtb: usize, el: u64) -> ! {
    log::init();
    kprintln!("Hello from our OS on the OnePlus 5!");
    let facts = facts::BootFacts::collect(dtb, el);
    facts.log();
    report::boot(&facts);
    restart()
}

/// Waits [`SHOW_MS`] so a human can see the screen, then restarts the phone.
pub fn restart() -> ! {
    kprintln!("restarting in {} ms", SHOW_MS);
    counter::delay_ms(SHOW_MS);
    kprintln!("bye");
    psci::system_reset()
}

#[panic_handler]
fn panic(info: &core::panic::PanicInfo) -> ! {
    kprintln!("PANIC: {info}");
    report::panic();
    restart()
}
