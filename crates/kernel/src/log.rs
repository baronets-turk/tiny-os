//! The kernel log: text that survives a restart, read back from Android
//! (see the `ramoops` crate for how).

use core::cell::UnsafeCell;
use core::fmt::{self, Write};

use cheeseburger::RAMOOPS;
use ramoops::{ConsoleZone, PhysMemory};

struct Log(UnsafeCell<Option<ConsoleZone<PhysMemory>>>);

unsafe impl Sync for Log {}

static LOG: Log = Log(UnsafeCell::new(None));

/// Starts a fresh log in the ramoops console zone.
///
/// Only CPU 0 runs and interrupts are masked, so nothing else can touch the log
/// while one call uses it. That changes in chapter 4 (interrupts); a lock comes then.
pub fn init() {
    let mem = unsafe { PhysMemory::new(RAMOOPS.console_base(), RAMOOPS.console_size) };
    unsafe { *LOG.0.get() = Some(ConsoleZone::new(mem)) };
}

/// Appends formatted text to the log; used by [`kprintln!`](crate::kprintln).
pub fn write_fmt(args: fmt::Arguments) {
    let zone = unsafe { (*LOG.0.get()).as_mut() };
    if let Some(zone) = zone {
        let _ = zone.write_fmt(args);
    }
}

/// Prints one line to the kernel log, like `println!`.
#[macro_export]
macro_rules! kprintln {
    ($($arg:tt)*) => {
        $crate::log::write_fmt(format_args!("{}\n", format_args!($($arg)*)))
    };
}
