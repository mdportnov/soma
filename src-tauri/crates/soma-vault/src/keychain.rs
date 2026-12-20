use keyring::Entry;

pub const SERVICE: &str = "com.soma.health";
/// Keychain entry holding the hex-encoded 32-byte data key (keychain mode only).
pub const KEY_USER: &str = "db-encryption-key";

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ReadError {
    Missing,
    Unavailable(String),
    Invalid(String),
}

fn entry() -> Result<Entry, String> {
    Entry::new(SERVICE, KEY_USER).map_err(|e| e.to_string())
}

fn decode_entry(result: Result<String, keyring::Error>) -> Result<[u8; 32], ReadError> {
    match result {
        Ok(hex) => parse_key(&hex).map_err(ReadError::Invalid),
        Err(keyring::Error::NoEntry) => Err(ReadError::Missing),
        Err(e) => Err(ReadError::Unavailable(e.to_string())),
    }
}

pub fn read_key_detailed() -> Result<[u8; 32], ReadError> {
    decode_entry(entry().map_err(ReadError::Unavailable)?.get_password())
}

pub fn read_key() -> Result<[u8; 32], String> {
    read_key_detailed().map_err(|e| match e {
        ReadError::Missing => "No database key in the keychain".into(),
        ReadError::Unavailable(e) => {
            format!("The keychain refused to release the database key: {e}")
        }
        ReadError::Invalid(e) => e,
    })
}

/// Reads the key, or mints and stores a fresh random one. Only ever called when
/// *enabling* encryption — never on the unlock path, where silently minting a
/// new key would turn "we can't read your key" into "your vault is now junk".
pub fn ensure_key(fresh: [u8; 32]) -> Result<[u8; 32], String> {
    let entry = entry()?;
    match entry.get_password() {
        Ok(hex) => parse_key(&hex),
        Err(keyring::Error::NoEntry) => {
            entry
                .set_password(&to_hex(&fresh))
                .map_err(|e| e.to_string())?;
            Ok(fresh)
        }
        Err(e) => Err(e.to_string()),
    }
}

pub fn delete_key() -> Result<(), String> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

/// Parses the hex form the key is stored (and passed on the CLI) in.
pub fn parse_key(hex: &str) -> Result<[u8; 32], String> {
    let bytes = from_hex(hex.trim())?;
    bytes
        .try_into()
        .map_err(|_| "the key must be exactly 32 bytes (64 hex characters)".to_string())
}

// ── hex (avoid pulling a base64 dependency for the keychain-stored key) ──────

pub fn to_hex(bytes: &[u8]) -> String {
    let mut s = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        s.push_str(&format!("{b:02x}"));
    }
    s
}

pub fn from_hex(s: &str) -> Result<Vec<u8>, String> {
    if s.is_empty() || s.len() % 2 != 0 {
        return Err("invalid key encoding: expected an even number of hex characters".into());
    }
    (0..s.len())
        .step_by(2)
        .map(|i| {
            u8::from_str_radix(&s[i..i + 2], 16)
                .map_err(|_| "invalid key encoding: not hexadecimal".to_string())
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keychain_outcomes_remain_distinct() {
        assert_eq!(
            decode_entry(Err(keyring::Error::NoEntry)),
            Err(ReadError::Missing)
        );
        assert!(matches!(
            decode_entry(Err(keyring::Error::Invalid(
                "entry".into(),
                "denied".into()
            ))),
            Err(ReadError::Unavailable(_))
        ));
        assert!(matches!(
            decode_entry(Ok("abc".into())),
            Err(ReadError::Invalid(_))
        ));
        assert_eq!(decode_entry(Ok(to_hex(&[7; 32]))), Ok([7; 32]));
    }

    #[test]
    fn hex_round_trips() {
        let bytes = [0u8, 1, 15, 16, 255, 128, 64];
        assert_eq!(from_hex(&to_hex(&bytes)).unwrap(), bytes);
    }

    #[test]
    fn rejects_malformed_hex() {
        assert!(from_hex("abc").is_err());
        assert!(from_hex("zz").is_err());
        assert!(from_hex("").is_err());
    }

    #[test]
    fn parses_a_64_character_key_and_rejects_other_lengths() {
        let key = [7u8; 32];
        assert_eq!(parse_key(&to_hex(&key)).unwrap(), key);
        assert_eq!(parse_key(&format!("  {}\n", to_hex(&key))).unwrap(), key);
        assert!(parse_key(&to_hex(&[7u8; 16])).unwrap_err().contains("32"));
    }
}
