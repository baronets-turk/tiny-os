//! What the kernel learns about the machine right after it gets control.

use aarch64::{counter, psci};
use cheeseburger::{DPU_BASE, WATCHDOG_EN};
use hal::mmio::Reg32;
use mdss::{Dpu, PINGPONG_COUNT};

use crate::kprintln;

/// Numbers read once at boot, then logged and shown on screen.
pub struct BootFacts {
    /// Exception level we run at (1 = kernel, 2 = hypervisor).
    pub el: u64,
    /// Device-tree address the bootloader passed in `x0`.
    pub dtb: usize,
    /// `AUTOREFRESH_CONFIG` of each display ping-pong block.
    pub autorefresh: [u32; PINGPONG_COUNT],
    /// The watchdog's enable register.
    pub watchdog: u32,
    /// Ticks per second of the CPU counter.
    pub counter_hz: u64,
    /// PSCI version reported by the firmware.
    pub psci: u32,
}

impl BootFacts {
    /// Reads every fact from the hardware.
    pub fn collect(dtb: usize, el: u64) -> Self {
        let dpu = unsafe { Dpu::new(DPU_BASE) };
        Self {
            el,
            dtb,
            autorefresh: core::array::from_fn(|pp| dpu.autorefresh(pp)),
            watchdog: unsafe { Reg32::new(WATCHDOG_EN) }.read(),
            counter_hz: counter::frequency(),
            psci: psci::version(),
        }
    }

    /// Writes every fact to the kernel log.
    pub fn log(&self) {
        kprintln!("exception level: EL{}", self.el);
        kprintln!("device tree at:  {:#x}", self.dtb);
        for (pp, value) in self.autorefresh.iter().enumerate() {
            kprintln!("ping-pong {pp} autorefresh: {value:#010x}");
        }
        kprintln!("watchdog enable: {:#x}", self.watchdog);
        kprintln!("counter:         {} Hz", self.counter_hz);
        kprintln!("PSCI version:    {}.{}", self.psci >> 16, self.psci & 0xFFFF);
    }
}
