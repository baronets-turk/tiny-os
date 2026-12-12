//! What happens when the CPU hits an exception (a fault, an interrupt) we cannot handle yet.

use crate::report;

#[unsafe(no_mangle)]
extern "C" fn kexception(vector: u64, esr: u64, elr: u64, far: u64) -> ! {
    report::exception(vector, esr, elr, far)
}
