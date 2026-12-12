//! Android boot image, header version 1: the container `fastboot boot` sends to the bootloader.
//!
//! Layout: one page of header, then the kernel, then the ramdisk, each padded to a whole page.
//! Field order from AOSP `system/tools/mkbootimg/include/bootimg/bootimg.h` (`boot_img_hdr_v1`).

/// The first 8 bytes of every boot image.
pub const MAGIC: &[u8; 8] = b"ANDROID!";

/// Size of the `boot_img_hdr_v1` structure in bytes.
pub const HEADER_V1_SIZE: usize = 1648;

const NAME_SIZE: usize = 16;
const CMDLINE_SIZE: usize = 512;
const ID_SIZE: usize = 32;
const EXTRA_CMDLINE_SIZE: usize = 1024;

/// What goes into a boot image.
pub struct BootImage<'a> {
    /// The kernel (for our bootloader: a gzip'd arm64 Image with the device tree appended).
    pub kernel: &'a [u8],
    /// The ramdisk; ours carries nothing, but the bootloader expects one.
    pub ramdisk: &'a [u8],
    /// Kernel command line, at most 511 bytes.
    pub cmdline: &'a str,
    /// Page size; 4096 on the OnePlus 5.
    pub page_size: u32,
}

impl BootImage<'_> {
    /// Packs everything into the bytes of a boot image.
    pub fn to_bytes(&self) -> Vec<u8> {
        assert!(self.cmdline.len() < CMDLINE_SIZE, "cmdline too long");
        let page = self.page_size as usize;
        assert!(page >= HEADER_V1_SIZE && page.is_power_of_two(), "bad page size");

        let mut header = Vec::with_capacity(HEADER_V1_SIZE);
        header.extend_from_slice(MAGIC);
        let words = [
            self.kernel.len() as u32,
            0,
            self.ramdisk.len() as u32,
            0,
            0,
            0,
            0,
            self.page_size,
            1,
            0,
        ];
        for w in words {
            header.extend_from_slice(&w.to_le_bytes());
        }
        header.extend_from_slice(&[0; NAME_SIZE]);
        header.extend_from_slice(&padded(self.cmdline.as_bytes(), CMDLINE_SIZE));
        header.extend_from_slice(&[0; ID_SIZE]);
        header.extend_from_slice(&[0; EXTRA_CMDLINE_SIZE]);
        header.extend_from_slice(&0u32.to_le_bytes());
        header.extend_from_slice(&0u64.to_le_bytes());
        header.extend_from_slice(&(HEADER_V1_SIZE as u32).to_le_bytes());
        debug_assert_eq!(header.len(), HEADER_V1_SIZE);

        let mut out = Vec::new();
        for part in [header.as_slice(), self.kernel, self.ramdisk] {
            out.extend_from_slice(part);
            out.resize(out.len().next_multiple_of(page), 0);
        }
        out
    }
}

fn padded(bytes: &[u8], size: usize) -> Vec<u8> {
    let mut v = bytes.to_vec();
    v.resize(size, 0);
    v
}

#[cfg(test)]
mod tests {
    use super::*;

    fn u32_at(b: &[u8], o: usize) -> u32 {
        u32::from_le_bytes(b[o..o + 4].try_into().unwrap())
    }

    fn sample() -> Vec<u8> {
        BootImage {
            kernel: &[0xAA; 5000],
            ramdisk: &[0xBB; 10],
            cmdline: "quiet",
            page_size: 4096,
        }
        .to_bytes()
    }

    #[test]
    fn header_fields_are_where_the_bootloader_reads_them() {
        let b = sample();
        assert_eq!(&b[0..8], MAGIC);
        assert_eq!(u32_at(&b, 8), 5000);
        assert_eq!(u32_at(&b, 16), 10);
        assert_eq!(u32_at(&b, 36), 4096);
        assert_eq!(u32_at(&b, 40), 1);
        assert_eq!(&b[64..69], b"quiet");
        assert_eq!(u32_at(&b, 1644), HEADER_V1_SIZE as u32);
    }

    #[test]
    fn parts_start_on_page_boundaries() {
        let b = sample();
        assert_eq!(b[4096], 0xAA);
        assert_eq!(b[4096 + 4999], 0xAA);
        assert_eq!(b[4096 + 5000], 0);
        assert_eq!(b[3 * 4096], 0xBB);
        assert_eq!(b.len(), 4 * 4096);
    }
}
