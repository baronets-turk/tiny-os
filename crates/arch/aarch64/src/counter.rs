//! The CPU's built-in stopwatch: a counter that ticks at a fixed rate from power-on.
//!
//! `CNTPCT_EL0` is the current count, `CNTFRQ_EL0` the ticks per second (set by the
//! firmware). Chapter 4 turns this into a timer that interrupts the CPU; here we only read it.

/// Ticks per second of [`now`].
pub fn frequency() -> u64 {
    read_cntfrq()
}

/// The current tick count.
pub fn now() -> u64 {
    read_cntpct()
}

/// Waits for `ms` milliseconds by watching the counter.
pub fn delay_ms(ms: u64) {
    let ticks = frequency() / 1000 * ms;
    let start = now();
    while now().wrapping_sub(start) < ticks {
        core::hint::spin_loop();
    }
}

#[cfg(target_arch = "aarch64")]
fn read_cntfrq() -> u64 {
    let v: u64;
    unsafe { core::arch::asm!("mrs {}, cntfrq_el0", out(reg) v, options(nomem, nostack)) };
    v
}

#[cfg(target_arch = "aarch64")]
fn read_cntpct() -> u64 {
    let v: u64;
    unsafe { core::arch::asm!("isb", "mrs {}, cntpct_el0", out(reg) v, options(nomem, nostack)) };
    v
}

#[cfg(not(target_arch = "aarch64"))]
fn read_cntfrq() -> u64 {
    unimplemented!("only on arm64")
}

#[cfg(not(target_arch = "aarch64"))]
fn read_cntpct() -> u64 {
    unimplemented!("only on arm64")
}
