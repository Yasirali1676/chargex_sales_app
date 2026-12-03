import '../models/session_user.dart';
import '../services/auth_service.dart';

/// Thin auth façade used by view models.
class AuthRepository {
  AuthRepository({AuthService? auth_service})
      : _auth = auth_service ?? AuthService();

  final AuthService _auth;

  AuthService get service => _auth;

  SessionUser? get user => _auth.user;
  String? get token => _auth.token;
  bool get is_signed_in => _auth.is_signed_in;

  Future<void> load_session() => _auth.load_session();
  Future<void> clear_session() => _auth.clear_session();
  Future<void> complete_handoff(String url) => _auth.complete_handoff(url);
  Future<void> complete_oauth_result(OauthLoginResult result) =>
      _auth.complete_oauth_result(result);
}
