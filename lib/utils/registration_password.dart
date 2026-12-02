import 'dart:math';

/// Mirrors sales portal `generateRegistrationPassword.js`.
/// Auto-generated at submit for OneID types (Retailer / Corporate).
String generate_registration_password({int length = 8}) {
  final target = length < 6 ? 6 : length;
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const special = '!@#\$%&*';
  const all = '$upper$lower$digits$special';
  final random = Random.secure();

  String pick(String alphabet) => alphabet[random.nextInt(alphabet.length)];

  final chars = <String>[
    pick(upper),
    pick(lower),
    pick(digits),
    pick(special),
  ];
  while (chars.length < target) {
    chars.add(pick(all));
  }
  for (var i = chars.length - 1; i > 0; i--) {
    final j = random.nextInt(i + 1);
    final tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join();
}

/// OneID account types that require a password on `POST /register-oneid`.
bool customer_type_requires_password(String customer_type) {
  final normalized = customer_type.toUpperCase().replaceAll(' ', '_');
  return normalized != 'INSTALLER' && normalized != 'END_USER';
}
