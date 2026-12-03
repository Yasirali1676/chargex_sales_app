import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

enum CxToastVariant { success, error }

/// Compact floating toast — title, message, icon, dismiss, countdown bar.
class CxToast {
  CxToast._();

  static OverlayEntry? _entry;
  static Timer? _timer;

  static const double _maxWidth = 300;

  static void success(
    BuildContext context, {
    required String message,
    String title = 'Success',
    Duration duration = const Duration(seconds: 5),
  }) {
    show(
      context,
      title: title,
      message: message,
      variant: CxToastVariant.success,
      duration: duration,
    );
  }

  static void error(
    BuildContext context, {
    required String message,
    String title = 'Something went wrong',
    Duration duration = const Duration(seconds: 5),
  }) {
    show(
      context,
      title: title,
      message: message,
      variant: CxToastVariant.error,
      duration: duration,
    );
  }

  static void show(
    BuildContext context, {
    required String title,
    required String message,
    CxToastVariant variant = CxToastVariant.success,
    Duration duration = const Duration(seconds: 5),
  }) {
    final trimmed = message.trim();
    if (trimmed.isEmpty) return;

    dismiss();

    final overlay = Overlay.maybeOf(context, rootOverlay: true);
    if (overlay == null) {
      final messenger = ScaffoldMessenger.maybeOf(context);
      messenger
        ?..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            behavior: SnackBarBehavior.floating,
            backgroundColor: Colors.transparent,
            elevation: 0,
            padding: EdgeInsets.zero,
            margin: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            duration: duration,
            content: Align(
              alignment: Alignment.center,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: _maxWidth),
                child: _ToastCard(
                  title: title,
                  message: trimmed,
                  variant: variant,
                  duration: duration,
                  onClose: () => messenger.hideCurrentSnackBar(),
                ),
              ),
            ),
          ),
        );
      return;
    }

    late OverlayEntry entry;
    entry = OverlayEntry(
      builder: (context) {
        final top = MediaQuery.paddingOf(context).top + 8;
        return Positioned(
          top: top,
          left: 12,
          right: 12,
          child: Material(
            color: Colors.transparent,
            child: Align(
              alignment: Alignment.topCenter,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: _maxWidth),
                child: _ToastCard(
                  title: title,
                  message: trimmed,
                  variant: variant,
                  duration: duration,
                  onClose: dismiss,
                ),
              ),
            ),
          ),
        );
      },
    );

    _entry = entry;
    overlay.insert(entry);
    _timer = Timer(duration, dismiss);
  }

  static void dismiss() {
    _timer?.cancel();
    _timer = null;
    _entry?.remove();
    _entry = null;
  }
}

class _ToastCard extends StatefulWidget {
  const _ToastCard({
    required this.title,
    required this.message,
    required this.variant,
    required this.duration,
    required this.onClose,
  });

  final String title;
  final String message;
  final CxToastVariant variant;
  final Duration duration;
  final VoidCallback onClose;

  @override
  State<_ToastCard> createState() => _ToastCardState();
}

class _ToastCardState extends State<_ToastCard> with TickerProviderStateMixin {
  late final AnimationController _progress;
  late final AnimationController _enter;

  bool get _isError => widget.variant == CxToastVariant.error;

  @override
  void initState() {
    super.initState();
    _enter = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 220),
    )..forward();
    _progress = AnimationController(vsync: this, duration: widget.duration)
      ..forward();
  }

  @override
  void dispose() {
    _progress.dispose();
    _enter.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);

    final border = _isError
        ? (dark ? const Color(0xFF7F1D1D) : const Color(0xFFFECACA))
        : (dark ? const Color(0xFF14532D) : const Color(0xFFA7F3D0));
    final iconBg = _isError
        ? (dark
            ? const Color(0xFF7F1D1D).withValues(alpha: .35)
            : const Color(0xFFFEF2F2))
        : (dark
            ? const Color(0xFF14532D).withValues(alpha: .35)
            : const Color(0xFFF0FDF4));
    final iconBorder = _isError
        ? (dark ? const Color(0xFF991B1B) : const Color(0xFFFECACA))
        : (dark ? const Color(0xFF166534) : const Color(0xFFBBF7D0));
    final accent =
        _isError ? const Color(0xFFB91C1C) : const Color(0xFF15803D);
    final titleColor = dark ? darkInk : const Color(0xFF111827);
    final messageColor = _isError
        ? (dark ? const Color(0xFFFECACA) : const Color(0xFFB91C1C))
        : (dark ? const Color(0xFFA7F3D0) : const Color(0xFF15803D));
    final barTrack = _isError
        ? (dark
            ? const Color(0xFF7F1D1D).withValues(alpha: .45)
            : const Color(0xFFFECACA))
        : (dark
            ? const Color(0xFF14532D).withValues(alpha: .45)
            : const Color(0xFFA7F3D0));
    final surface = dark ? darkPanelElevated : Colors.white;

    return FadeTransition(
      opacity: CurvedAnimation(parent: _enter, curve: Curves.easeOut),
      child: SlideTransition(
        position: Tween<Offset>(
          begin: const Offset(0, -0.1),
          end: Offset.zero,
        ).animate(CurvedAnimation(parent: _enter, curve: Curves.easeOutCubic)),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: border),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: dark ? .4 : .08),
                blurRadius: 12,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(10, 8, 4, 8),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 26,
                        height: 26,
                        decoration: BoxDecoration(
                          color: iconBg,
                          borderRadius: BorderRadius.circular(7),
                          border: Border.all(color: iconBorder),
                        ),
                        child: Icon(
                          _isError
                              ? Icons.warning_amber_rounded
                              : Icons.check_circle_outline_rounded,
                          size: 15,
                          color: accent,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.only(top: 1),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                widget.title,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: titleColor,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 12.5,
                                  height: 1.2,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                widget.message,
                                maxLines: 3,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: messageColor,
                                  fontWeight: FontWeight.w500,
                                  fontSize: 11,
                                  height: 1.3,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      IconButton(
                        visualDensity: VisualDensity.compact,
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(
                          minWidth: 28,
                          minHeight: 28,
                        ),
                        tooltip: 'Dismiss',
                        onPressed: widget.onClose,
                        icon: Icon(
                          Icons.close_rounded,
                          size: 16,
                          color: dark ? darkMuted : const Color(0xFF6B7280),
                        ),
                      ),
                    ],
                  ),
                ),
                AnimatedBuilder(
                  animation: _progress,
                  builder: (context, _) {
                    return SizedBox(
                      height: 2,
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          ColoredBox(color: barTrack),
                          FractionallySizedBox(
                            alignment: Alignment.centerLeft,
                            widthFactor: (1 - _progress.value).clamp(0.0, 1.0),
                            child: ColoredBox(color: accent),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
