//! What happens when the CPU hits an exception (a fault, an interrupt) we cannot handle yet:
//! log it, show it, restart.

use crate::{kprintln, report, restart};

#[unsafe(no_mangle)]
extern "C" fn kexception(vector: u64, esr: u64, elr: u64, far: u64) -> ! {
    kprintln!("EXCEPTION vector={vector} esr={esr:#x} elr={elr:#x} far={far:#x}");
    report::exception(vector, esr, elr, far);
    restart()
}
