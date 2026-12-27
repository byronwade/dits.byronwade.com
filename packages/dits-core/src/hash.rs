//! BLAKE3 hashing for content addressing.

use serde::{Deserialize, Serialize};
use std::fmt;

/// Size of a BLAKE3 hash in bytes (32 bytes = 256 bits).
pub const HASH_SIZE: usize = 32;

/// Error returned when constructing a [`struct@Hash`] from a byte slice whose
/// length is not [`HASH_SIZE`].
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct HashLengthError {
    pub actual: usize,
}

impl fmt::Display for HashLengthError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "invalid hash length: expected {HASH_SIZE} bytes, got {}",
            self.actual
        )
    }
}

impl std::error::Error for HashLengthError {}

/// A content-addressable hash using BLAKE3.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub struct Hash([u8; HASH_SIZE]);

impl Hash {
    /// Create a hash from raw bytes.
    pub fn from_bytes(bytes: [u8; HASH_SIZE]) -> Self {
        Self(bytes)
    }

    /// Create a hash from a byte slice, returning [`HashLengthError`] if its
    /// length is not [`HASH_SIZE`].
    pub fn try_from_slice(slice: &[u8]) -> Result<Self, HashLengthError> {
        let bytes: [u8; HASH_SIZE] = slice.try_into().map_err(|_| HashLengthError {
            actual: slice.len(),
        })?;
        Ok(Self(bytes))
    }

    /// Create a hash from a slice. Panics if wrong length.
    #[deprecated(note = "use Hash::try_from_slice or Hash::from_bytes instead")]
    pub fn from_slice(slice: &[u8]) -> Self {
        Self::try_from_slice(slice).expect("hash slice must be 32 bytes")
    }

    /// Parse a hash from a hex string.
    pub fn from_hex(hex: &str) -> Result<Self, hex::FromHexError> {
        let mut bytes = [0u8; HASH_SIZE];
        hex::decode_to_slice(hex, &mut bytes)?;
        Ok(Self::from_bytes(bytes))
    }

    /// Get the raw bytes.
    pub fn as_bytes(&self) -> &[u8; HASH_SIZE] {
        &self.0
    }

    /// Convert to hex string.
    pub fn to_hex(&self) -> String {
        hex::encode(self.0)
    }

    /// Get short form (first 8 hex chars).
    pub fn short(&self) -> String {
        self.to_hex()[..8].to_string()
    }

    /// The zero hash.
    pub const ZERO: Self = Self([0u8; HASH_SIZE]);

    /// Check if this is the zero hash.
    pub fn is_zero(&self) -> bool {
        self.0 == [0u8; HASH_SIZE]
    }

    /// Get the object path for this hash (first 2 chars as directory).
    /// Example: "ab/cdef1234..." for hash "abcdef1234..."
    pub fn object_path(&self) -> String {
        let hex = self.to_hex();
        format!("{}/{}", &hex[..2], &hex[2..])
    }
}

impl Default for Hash {
    fn default() -> Self {
        Self::ZERO
    }
}

impl TryFrom<&[u8]> for Hash {
    type Error = HashLengthError;

    fn try_from(slice: &[u8]) -> Result<Self, Self::Error> {
        Self::try_from_slice(slice)
    }
}

impl fmt::Display for Hash {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.to_hex())
    }
}

impl fmt::Debug for Hash {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Hash({})", self.short())
    }
}

/// Hasher for computing BLAKE3 hashes.
pub struct Hasher {
    inner: blake3::Hasher,
}

impl Hasher {
    /// Create a new hasher.
    pub fn new() -> Self {
        Self {
            inner: blake3::Hasher::new(),
        }
    }

    /// Update the hasher with data.
    pub fn update(&mut self, data: &[u8]) -> &mut Self {
        self.inner.update(data);
        self
    }

    /// Finalize and return the hash.
    pub fn finalize(&self) -> Hash {
        let hash = self.inner.finalize();
        Hash::from_bytes(*hash.as_bytes())
    }

    /// Compute hash of data in one call.
    pub fn hash(data: &[u8]) -> Hash {
        let hash = blake3::hash(data);
        Hash::from_bytes(*hash.as_bytes())
    }
}

impl Default for Hasher {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_hash_deterministic() {
        let data = b"hello world";
        let hash1 = Hasher::hash(data);
        let hash2 = Hasher::hash(data);
        assert_eq!(hash1, hash2);
    }

    #[test]
    fn test_hash_hex_roundtrip() {
        let hash = Hasher::hash(b"test data");
        let hex = hash.to_hex();
        let parsed = Hash::from_hex(&hex).unwrap();
        assert_eq!(hash, parsed);
    }

    #[test]
    fn test_incremental_hash() {
        let hash1 = Hasher::hash(b"hello world");

        let mut hasher = Hasher::new();
        hasher.update(b"hello ");
        hasher.update(b"world");
        let hash2 = hasher.finalize();

        assert_eq!(hash1, hash2);
    }

    #[test]
    fn test_object_path() {
        let hash = Hasher::hash(b"test");
        let path = hash.object_path();
        assert!(path.contains('/'));
        assert_eq!(path.len(), 65); // 2 + 1 + 62
    }

    #[test]
    fn test_try_from_slice_and_invalid_hex() {
        let hash = Hasher::hash(b"slice test");
        assert_eq!(Hash::try_from_slice(hash.as_bytes()), Ok(hash));
        assert_eq!(Hash::try_from(hash.as_bytes().as_slice()), Ok(hash));
        assert_eq!(
            Hash::try_from_slice(&[0u8; 31]),
            Err(HashLengthError { actual: 31 })
        );
        assert_eq!(
            Hash::try_from_slice(&[0u8; 33]),
            Err(HashLengthError { actual: 33 })
        );
        assert_eq!(
            Hash::from_hex("abcd"),
            Err(hex::FromHexError::InvalidStringLength)
        );
        assert_eq!(Hash::from_hex("abc"), Err(hex::FromHexError::OddLength));
    }
}
