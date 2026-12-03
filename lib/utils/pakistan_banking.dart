/// Pakistan identity / banking helpers — parity with web `pakistanBanking.js`.
library;

const int cnicDigits = 13;

String formatCnicInput(String? raw) {
  final digits = (raw ?? '').replaceAll(RegExp(r'\D'), '');
  final clipped = digits.length > cnicDigits
      ? digits.substring(0, cnicDigits)
      : digits;
  if (clipped.length <= 5) return clipped;
  if (clipped.length <= 12) {
    return '${clipped.substring(0, 5)}-${clipped.substring(5)}';
  }
  return '${clipped.substring(0, 5)}-'
      '${clipped.substring(5, 12)}-'
      '${clipped.substring(12)}';
}

bool isValidCnic(String? raw) =>
    (raw ?? '').replaceAll(RegExp(r'\D'), '').length == cnicDigits;

String formatNtnInput(String? raw) =>
    (raw ?? '').replaceAll(RegExp(r'\D'), '').substringSafe(0, 9);

bool isValidNtn(String? raw) {
  final digits = (raw ?? '').replaceAll(RegExp(r'\D'), '');
  return digits.length >= 7 && digits.length <= 9;
}

String formatIbanInput(String? raw) {
  var cleaned = (raw ?? '')
      .replaceAll(RegExp(r'\s+'), '')
      .toUpperCase()
      .replaceAll(RegExp(r'[^A-Z0-9]'), '');
  if (cleaned.isEmpty) return '';
  if (!cleaned.startsWith('PK') && RegExp(r'^\d').hasMatch(cleaned)) {
    cleaned = 'PK$cleaned';
  }
  return cleaned.length > 24 ? cleaned.substring(0, 24) : cleaned;
}

bool isValidPkIban(String? raw) {
  final value = (raw ?? '').replaceAll(RegExp(r'\s+'), '').toUpperCase();
  return RegExp(r'^PK\d{2}[A-Z0-9]{20}$').hasMatch(value);
}

String formatBankAccountInput(String? raw) =>
    (raw ?? '').replaceAll(RegExp(r'\D'), '').substringSafe(0, 20);

bool isValidPkBankAccount(String? raw) {
  final digits = (raw ?? '').replaceAll(RegExp(r'\D'), '');
  return digits.length >= 8 && digits.length <= 20;
}

extension on String {
  String substringSafe(int start, int end) {
    if (isEmpty) return '';
    final safeEnd = end > length ? length : end;
    if (start >= safeEnd) return '';
    return substring(start, safeEnd);
  }
}
