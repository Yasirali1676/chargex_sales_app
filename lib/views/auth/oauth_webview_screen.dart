import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../widgets/widgets.dart';
import '../../config/api_config.dart';
import '../../services/auth_service.dart';

/// OneID OAuth entry.
///
/// Native mobile uses the **same production web OAuth path** as the sales
/// portal SPA (`GET /auth/login` → OneID → registered HTTPS callback →
/// `/auth/handoff#token=`). That avoids OneID `REDIRECT_URI_MISMATCH` from
/// custom-scheme / PKCE redirect_uris that are not registered in OneID admin.
///
/// Flutter web cannot embed WebView, so it opens login externally and pastes
/// the handoff URL / JWT.
class OauthWebviewScreen extends StatelessWidget {
  const OauthWebviewScreen({super.key});

  @override
  Widget build(BuildContext context) {
    if (kIsWeb) return const _WebOauthScreen();
    return const _NativeHandoffOauthScreen();
  }
}

class _WebOauthScreen extends StatefulWidget {
  const _WebOauthScreen();

  @override
  State<_WebOauthScreen> createState() => _WebOauthScreenState();
}

class _WebOauthScreenState extends State<_WebOauthScreen> {
  final _token = TextEditingController();
  String? _error;
  var _opening = false;

  @override
  void dispose() {
    _token.dispose();
    super.dispose();
  }

  Future<void> _open_login() async {
    setState(() {
      _opening = true;
      _error = null;
    });
    try {
      final uri = Uri.parse(ApiConfig.auth_login_url);
      final launched = await launchUrl(
        uri,
        webOnlyWindowName: '_blank',
        mode: LaunchMode.externalApplication,
      );
      if (!launched) {
        setState(() => _error = 'Could not open OneID login.');
      }
    } catch (error) {
      setState(() => _error = '$error');
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  void _submit() {
    final raw = _token.text.trim();
    if (raw.isEmpty) {
      setState(() => _error = 'Paste the handoff URL or JWT token.');
      return;
    }
    String handoff;
    if (raw.startsWith('http') || raw.contains('token=')) {
      handoff = raw.contains('token=')
          ? raw
          : '${ApiConfig.portal_origin}${ApiConfig.auth_handoff_path}#token=$raw';
    } else {
      handoff =
          '${ApiConfig.portal_origin}${ApiConfig.auth_handoff_path}#token=$raw';
    }
    if (AuthService.parse_handoff_url(handoff) == null && !raw.contains('.')) {
      setState(
        () => _error = 'That does not look like a valid handoff URL or JWT.',
      );
      return;
    }
    if (AuthService.parse_handoff_url(handoff) == null) {
      handoff =
          '${ApiConfig.portal_origin}${ApiConfig.auth_handoff_path}#token=$raw';
    }
    Navigator.of(context).pop(OauthLoginResult.handoff(handoff));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: CxAppBar(
      title: 'Sign in with OneID',
      subtitle: 'VeevoTech OneID',
      showBack: false,
      leading: Padding(
        padding: const EdgeInsets.only(left: 8),
        child: Center(
          child: CxAppBarAction(
            icon: Icons.close_rounded,
            tooltip: 'Close',
            onPressed: () => Navigator.of(context).pop(),
          ),
        ),
      ),
    ),
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const ChargeXBrandRow(
            logo_size: 40,
            title: 'ChargeX Sales',
            subtitle: 'OneID sign-in',
          ),
          const SizedBox(height: 18),
          const LiveApiNotice(),
          const SizedBox(height: 18),
          const Text(
            'Browser sign-in',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 20),
          ),
          const SizedBox(height: 8),
          const Text(
            'Flutter Web cannot embed the OneID WebView. Open login in a new tab, finish OneID, then copy the handoff page URL (it contains #token=…) or the JWT and paste it below.',
            style: TextStyle(color: mutedInk, height: 1.45),
          ),
          const SizedBox(height: 18),
          PrimaryButton(
            label: _opening ? 'Opening…' : 'Open OneID login',
            icon: Icons.open_in_new_rounded,
            onPressed: _opening ? null : _open_login,
            enabled: !_opening,
          ),
          const SizedBox(height: 18),
          TextField(
            controller: _token,
            minLines: 3,
            maxLines: 6,
            decoration: InputDecoration(
              labelText: 'Handoff URL or token',
              hintText: 'https://sales.chargex.pk/auth/handoff#token=…',
              filled: true,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(13),
              ),
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(
              _error!,
              style: const TextStyle(color: brandRed, fontSize: 12),
            ),
          ],
          const SizedBox(height: 18),
          PrimaryButton(
            label: 'Continue with pasted token',
            icon: Icons.verified_user_outlined,
            onPressed: _submit,
          ),
        ],
      ),
    ),
  );
}

/// In-app WebView using the production sales-portal OAuth handoff flow.
class _NativeHandoffOauthScreen extends StatefulWidget {
  const _NativeHandoffOauthScreen();

  @override
  State<_NativeHandoffOauthScreen> createState() =>
      _NativeHandoffOauthScreenState();
}

class _NativeHandoffOauthScreenState extends State<_NativeHandoffOauthScreen> {
  late final WebViewController _controller;
  var _loading = true;
  var _completing = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageStarted: (_) {
            if (mounted) setState(() => _loading = true);
          },
          onPageFinished: (url) async {
            if (mounted) setState(() => _loading = false);
            await _maybe_complete(url);
          },
          onNavigationRequest: (request) {
            // Fire-and-forget; prevent only when URL already has a token.
            final sync_hit = AuthService.parse_handoff_url(request.url) != null;
            _maybe_complete(request.url);
            return sync_hit
                ? NavigationDecision.prevent
                : NavigationDecision.navigate;
          },
          onWebResourceError: (error) {
            final failing = error.url;
            if (failing != null) {
              _maybe_complete(failing);
              return;
            }
            if (mounted) {
              setState(() {
                _error = error.description;
                _loading = false;
              });
            }
          },
        ),
      )
      // Same entry as the sales portal web app — registered redirect_uri only.
      ..loadRequest(Uri.parse(ApiConfig.auth_login_url));
  }

  Future<bool> _maybe_complete(String url) async {
    if (_completing) return true;

    var candidate = url;
    if (AuthService.parse_handoff_url(candidate) == null) {
      // Android WebView often omits `#fragment` from reported URLs — read it
      // from the page when we land on the handoff path.
      final uri = Uri.tryParse(url);
      final on_handoff =
          uri != null && uri.path.contains(ApiConfig.auth_handoff_path);
      if (on_handoff) {
        try {
          final href = await _controller.runJavaScriptReturningResult(
            'window.location.href',
          );
          final href_str = '$href'.replaceAll('"', '');
          if (AuthService.parse_handoff_url(href_str) != null) {
            candidate = href_str;
          }
        } catch (_) {
          // Keep trying with the navigation URL.
        }
      }
    }

    if (AuthService.parse_handoff_url(candidate) == null) return false;

    _completing = true;
    if (!mounted) return true;
    Navigator.of(context).pop(OauthLoginResult.handoff(candidate));
    return true;
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: CxAppBar(
      title: 'Sign in with OneID',
      subtitle: 'Secure browser handoff',
      showBack: false,
      leading: Padding(
        padding: const EdgeInsets.only(left: 8),
        child: Center(
          child: CxAppBarAction(
            icon: Icons.close_rounded,
            tooltip: 'Close',
            onPressed: () => Navigator.of(context).pop(),
          ),
        ),
      ),
      actions: const [
        Padding(
          padding: EdgeInsets.only(right: 4),
          child: ChargeXLogo(size: 28, border_radius: 8, show_shadow: false),
        ),
      ],
    ),
    body: Stack(
      children: [
        WebViewWidget(controller: _controller),
        if (_loading)
          const LinearProgressIndicator(color: brandRed, minHeight: 2),
        if (_error != null)
          Positioned(
            left: 16,
            right: 16,
            bottom: 24,
            child: Material(
              color: const Color(0xFFFFE9EA),
              borderRadius: BorderRadius.circular(12),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Text(
                  _error!,
                  style: const TextStyle(color: brandRed, fontSize: 12),
                ),
              ),
            ),
          ),
      ],
    ),
  );
}
