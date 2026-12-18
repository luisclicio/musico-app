//! Text folding for search: lower case, no accents.

use unicode_normalization::UnicodeNormalization;

/// `s` in lower case without diacritics: "Maré" and "MARE" both fold to "mare".
pub fn fold(s: &str) -> String {
    s.nfd().filter(|c| !('\u{300}'..='\u{36f}').contains(c)).flat_map(char::to_lowercase).collect()
}

/// `s` with `LIKE`'s wildcards escaped by `\`.
pub fn escape_like(s: &str) -> String {
    s.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folds_case_and_accents() {
        assert_eq!(fold("Maré ALTA, Ação"), "mare alta, acao");
    }

    #[test]
    fn escapes_wildcards() {
        assert_eq!(escape_like("50%_off\\"), "50\\%\\_off\\\\");
    }
}
