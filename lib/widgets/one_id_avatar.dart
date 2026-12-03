import 'dart:typed_data';

import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

import '../config/api_config.dart';
import '../models/session_user.dart';
import '../services/auth_service.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// Circular OneID profile image with disk cache, loading state, and
/// initials fallback. Handles JPEG/PNG/WebP and OneID's SVG placeholders
/// (`GET https://oneid-bk.veevotech.com/dp/files/{oneId}`).
class OneIdAvatar extends StatefulWidget {
  const OneIdAvatar({
    super.key,
    required this.oneId,
    this.name = '',
    this.authToken,
    this.size = 48,
    this.backgroundColor,
    this.foregroundColor,
    this.gradient,
    this.boxShadow,
    this.showOnlineDot = false,
    this.onlineDotBorderColor,
    this.fontSize,
  });

  final String oneId;
  final String name;

  /// Optional OneID JWT — sent as Bearer when present (CORS allows it).
  final String? authToken;
  final double size;
  final Color? backgroundColor;
  final Color? foregroundColor;
  final Gradient? gradient;
  final List<BoxShadow>? boxShadow;
  final bool showOnlineDot;
  final Color? onlineDotBorderColor;
  final double? fontSize;

  @override
  State<OneIdAvatar> createState() => _OneIdAvatarState();
}

class _OneIdAvatarState extends State<OneIdAvatar> {
  static final CacheManager _cache = CacheManager(
    Config(
      'oneid_dp_cache',
      stalePeriod: const Duration(days: 7),
      maxNrOfCacheObjects: 200,
    ),
  );

  _DpImage? _image;
  bool _loading = false;
  Object? _loadToken;

  String get _initial {
    final trimmed = widget.name.trim();
    if (trimmed.isEmpty) return '?';
    final first = trimmed.split(RegExp(r'[\s@]')).first;
    if (first.isEmpty) return '?';
    return first[0].toUpperCase();
  }

  String? get _resolvedUserId {
    final direct = SessionUser.normalize_dp_user_id(widget.oneId);
    if (direct != null) return direct;
    final token = widget.authToken;
    if (token == null || token.isEmpty) return null;
    final payload = AuthService.decode_jwt_payload(token);
    if (payload == null) return null;
    return SessionUser.normalize_dp_user_id(
      SessionUser.resolve_oneid(payload),
    );
  }

  @override
  void initState() {
    super.initState();
    _startLoad();
  }

  @override
  void didUpdateWidget(covariant OneIdAvatar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.oneId != widget.oneId ||
        oldWidget.authToken != widget.authToken) {
      _startLoad();
    }
  }

  void _startLoad() {
    final userId = _resolvedUserId;
    if (userId == null) {
      setState(() {
        _image = null;
        _loading = false;
      });
      return;
    }
    final token = Object();
    _loadToken = token;
    setState(() {
      _loading = true;
      _image = null;
    });
    _fetch(userId, token);
  }

  Future<void> _fetch(String userId, Object token) async {
    try {
      final url = ApiConfig.oneid_profile_image_url(userId);
      final headers = <String, String>{
        'Accept': 'image/avif,image/webp,image/png,image/jpeg,image/svg+xml,*/*',
      };
      final auth = widget.authToken?.trim();
      if (auth != null && auth.isNotEmpty) {
        headers['Authorization'] = 'Bearer $auth';
      }

      final file = await _cache.getSingleFile(url, headers: headers);
      final bytes = await file.readAsBytes();
      if (!mounted || !identical(_loadToken, token)) return;

      final parsed = _DpImage.tryParse(Uint8List.fromList(bytes));
      setState(() {
        _image = parsed;
        _loading = false;
      });
    } catch (_) {
      if (!mounted || !identical(_loadToken, token)) return;
      setState(() {
        _image = null;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final avatar = Container(
      width: widget.size,
      height: widget.size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: widget.gradient == null
            ? (widget.backgroundColor ?? brandRed.withValues(alpha: .12))
            : null,
        gradient: widget.gradient,
        boxShadow: widget.boxShadow,
      ),
      clipBehavior: Clip.antiAlias,
      alignment: Alignment.center,
      child: _buildContent(),
    );

    if (!widget.showOnlineDot) return avatar;

    final dark = Cx.isDark(context);
    final border = widget.onlineDotBorderColor ??
        (dark ? darkPanelElevated : Colors.white);
    final dot = (widget.size * 0.22).clamp(10.0, 14.0);

    return Stack(
      clipBehavior: Clip.none,
      children: [
        avatar,
        Positioned(
          right: widget.size >= 52 ? 0 : 1,
          bottom: widget.size >= 52 ? 0 : 1,
          child: Container(
            width: dot,
            height: dot,
            decoration: BoxDecoration(
              color: Cx.green,
              shape: BoxShape.circle,
              border: Border.all(color: border, width: 2),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildContent() {
    final image = _image;
    if (image != null) {
      return SizedBox(
        width: widget.size,
        height: widget.size,
        child: image.build(),
      );
    }
    if (_loading) {
      return _Loading(size: widget.size);
    }
    return _Fallback(
      initial: _initial,
      size: widget.size,
      foregroundColor: widget.foregroundColor,
      fontSize: widget.fontSize,
    );
  }
}

class _DpImage {
  const _DpImage._({required this.bytes, required this.isSvg});

  final Uint8List bytes;
  final bool isSvg;

  static _DpImage? tryParse(Uint8List bytes) {
    if (bytes.isEmpty) return null;
    if (_isSvg(bytes)) return _DpImage._(bytes: bytes, isSvg: true);
    if (_isRaster(bytes)) return _DpImage._(bytes: bytes, isSvg: false);
    return null;
  }

  Widget build() {
    if (isSvg) {
      return SvgPicture.memory(
        bytes,
        fit: BoxFit.cover,
        alignment: Alignment.center,
        placeholderBuilder: (_) => const SizedBox.expand(),
      );
    }
    return Image.memory(
      bytes,
      fit: BoxFit.cover,
      alignment: Alignment.center,
      gaplessPlayback: true,
      filterQuality: FilterQuality.medium,
    );
  }

  static bool _isSvg(Uint8List bytes) {
    final start = String.fromCharCodes(
      bytes.take(bytes.length < 256 ? bytes.length : 256),
    ).trimLeft().toLowerCase();
    return start.startsWith('<svg') ||
        start.startsWith('<?xml') ||
        start.contains('<svg');
  }

  static bool _isRaster(Uint8List bytes) {
    if (bytes.length < 4) return false;
    // JPEG
    if (bytes[0] == 0xFF && bytes[1] == 0xD8) return true;
    // PNG
    if (bytes[0] == 0x89 &&
        bytes[1] == 0x50 &&
        bytes[2] == 0x4E &&
        bytes[3] == 0x47) {
      return true;
    }
    // GIF
    if (bytes[0] == 0x47 && bytes[1] == 0x49 && bytes[2] == 0x46) return true;
    // WebP: RIFF....WEBP
    if (bytes.length >= 12 &&
        bytes[0] == 0x52 &&
        bytes[1] == 0x49 &&
        bytes[2] == 0x46 &&
        bytes[3] == 0x46 &&
        bytes[8] == 0x57 &&
        bytes[9] == 0x45 &&
        bytes[10] == 0x42 &&
        bytes[11] == 0x50) {
      return true;
    }
    return false;
  }
}

class _Loading extends StatelessWidget {
  const _Loading({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: Center(
        child: SizedBox(
          width: size * 0.36,
          height: size * 0.36,
          child: CircularProgressIndicator(
            strokeWidth: 2,
            color: Colors.white.withValues(alpha: .85),
          ),
        ),
      ),
    );
  }
}

class _Fallback extends StatelessWidget {
  const _Fallback({
    required this.initial,
    required this.size,
    this.foregroundColor,
    this.fontSize,
  });

  final String initial;
  final double size;
  final Color? foregroundColor;
  final double? fontSize;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Text(
        initial,
        textAlign: TextAlign.center,
        style: TextStyle(
          color: foregroundColor ?? Colors.white,
          fontWeight: FontWeight.w800,
          fontSize: fontSize ?? size * 0.38,
          height: 1,
        ),
      ),
    );
  }
}
