//! The 64-byte header at the start of every arm64 Linux `Image`, which the bootloader reads.
//!
//! Layout (Linux `Documentation/arch/arm64/booting.rst`):
//! code0 u32, code1 u32, text_offset u64, image_size u64, flags u64,
//! res2..res4 u64, magic u32 = "ARM\x64", res5 u32.

use std::fmt;

/// Size of the header in bytes.
pub const HEADER_SIZE: usize = 64;

/// `"ARM\x64"` read as a little-endian u32.
pub const MAGIC: u32 = 0x644D_5241;

/// Offset of the kernel from the start of RAM that the bootloader expects.
pub const TEXT_OFFSET: u64 = 0x8_0000;

/// The fields of an arm64 Image header we care about.
#[derive(Debug, PartialEq, Eq)]
pub struct Header {
    /// First instruction; must branch past the header.
    pub code0: u32,
    /// Where in RAM, from its start, the kernel wants to be loaded.
    pub text_offset: u64,
    /// Bytes of memory the kernel needs, including zeroed data and the stack.
    pub image_size: u64,
    /// Endianness, page size and placement bits.
    pub flags: u64,
    /// Must be [`MAGIC`].
    pub magic: u32,
}

/// Why an image is not something the bootloader will start.
#[derive(Debug, PartialEq, Eq)]
pub enum HeaderError {
    /// Fewer than 64 bytes.
    TooShort,
    /// No `"ARM\x64"` at offset 0x38.
    BadMagic(u32),
    /// The first instruction is not an unconditional branch.
    NotABranch(u32),
    /// `text_offset` is not 0x80000.
    BadTextOffset(u64),
    /// `image_size` is zero or smaller than the file.
    BadImageSize { header: u64, file: usize },
}

impl fmt::Display for HeaderError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::TooShort => write!(f, "image shorter than the 64-byte arm64 header"),
            Self::BadMagic(m) => write!(f, "magic is {m:#x}, expected {MAGIC:#x} (\"ARM\\x64\")"),
            Self::NotABranch(c) => write!(f, "first instruction {c:#010x} is not a branch"),
            Self::BadTextOffset(t) => write!(f, "text_offset {t:#x}, expected {TEXT_OFFSET:#x}"),
            Self::BadImageSize { header, file } => {
                write!(
                    f,
                    "image_size {header:#x} is smaller than the file ({file:#x} bytes)"
                )
            }
        }
    }
}

impl std::error::Error for HeaderError {}

/// Reads and checks the header of a flat kernel image.
pub fn parse(image: &[u8]) -> Result<Header, HeaderError> {
    if image.len() < HEADER_SIZE {
        return Err(HeaderError::TooShort);
    }
    let u32_at = |o: usize| u32::from_le_bytes(image[o..o + 4].try_into().unwrap());
    let u64_at = |o: usize| u64::from_le_bytes(image[o..o + 8].try_into().unwrap());
    let header = Header {
        code0: u32_at(0x00),
        text_offset: u64_at(0x08),
        image_size: u64_at(0x10),
        flags: u64_at(0x18),
        magic: u32_at(0x38),
    };
    if header.magic != MAGIC {
        return Err(HeaderError::BadMagic(header.magic));
    }
    if header.code0 >> 26 != 0b000101 {
        return Err(HeaderError::NotABranch(header.code0));
    }
    if header.text_offset != TEXT_OFFSET {
        return Err(HeaderError::BadTextOffset(header.text_offset));
    }
    if header.image_size < image.len() as u64 {
        return Err(HeaderError::BadImageSize {
            header: header.image_size,
            file: image.len(),
        });
    }
    Ok(header)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn image(code0: u32, text_offset: u64, image_size: u64, magic: u32) -> Vec<u8> {
        let mut v = vec![0u8; 128];
        v[0..4].copy_from_slice(&code0.to_le_bytes());
        v[8..16].copy_from_slice(&text_offset.to_le_bytes());
        v[16..24].copy_from_slice(&image_size.to_le_bytes());
        v[0x38..0x3C].copy_from_slice(&magic.to_le_bytes());
        v
    }

    const BRANCH: u32 = 0x1400_0010;

    #[test]
    fn accepts_a_good_header() {
        let h = parse(&image(BRANCH, TEXT_OFFSET, 4096, MAGIC)).unwrap();
        assert_eq!(h.image_size, 4096);
    }

    #[test]
    fn magic_spells_arm64() {
        assert_eq!(&MAGIC.to_le_bytes(), b"ARM\x64");
    }

    #[test]
    fn rejects_wrong_magic() {
        let err = parse(&image(BRANCH, TEXT_OFFSET, 4096, 0)).unwrap_err();
        assert_eq!(err, HeaderError::BadMagic(0));
    }

    #[test]
    fn rejects_a_first_word_that_is_not_a_branch() {
        let err = parse(&image(0xD503_201F, TEXT_OFFSET, 4096, MAGIC)).unwrap_err();
        assert_eq!(err, HeaderError::NotABranch(0xD503_201F));
    }

    #[test]
    fn rejects_wrong_text_offset() {
        let err = parse(&image(BRANCH, 0, 4096, MAGIC)).unwrap_err();
        assert_eq!(err, HeaderError::BadTextOffset(0));
    }

    #[test]
    fn rejects_image_size_smaller_than_file() {
        let err = parse(&image(BRANCH, TEXT_OFFSET, 64, MAGIC)).unwrap_err();
        assert_eq!(
            err,
            HeaderError::BadImageSize {
                header: 64,
                file: 128
            }
        );
    }

    #[test]
    fn rejects_short_input() {
        assert_eq!(parse(&[0; 10]).unwrap_err(), HeaderError::TooShort);
    }
}
