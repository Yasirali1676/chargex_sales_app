import 'package:material_ui/material_ui.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_theme.dart';

class PastelCardShell extends StatelessWidget {
  const PastelCardShell({
    super.key,
    required this.child,
    this.accent,
    this.soft,
    this.padding = 12,
    this.width,
    this.height,
    this.onTap,
    this.borderRadius,
  });

  final Widget child;
  final Color? accent;
  final Color? soft;
  final double padding;
  final double? width;
  final double? height;
  final VoidCallback? onTap;
  final BorderRadius? borderRadius;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final tone = accent ?? Cx.blue;
    final wash = soft ?? tone.withValues(alpha: .14);
    final radius = borderRadius ?? Cx.brLg;

    final shell = Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        borderRadius: radius,
        border: Border.all(
          color: dark
              ? darkEdge
              : tone.withValues(alpha: .12),
        ),
        color: dark ? darkPanelElevated : null,
        gradient: dark
            ? null
            : LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Colors.white,
                  Color.lerp(Colors.white, wash, .45)!,
                  wash.withValues(alpha: .85),
                ],
                stops: const [0, .55, 1],
              ),
        boxShadow: dark ? const [] : Cx.softShadowFor(context),
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Stack(
          children: [
            if (!dark) ...[
              Positioned(
                right: -28,
                top: -34,
                child: _PastelBlob(
                  size: 96,
                  color: tone.withValues(alpha: .10),
                ),
              ),
              Positioned(
                left: -36,
                bottom: -42,
                child: _PastelBlob(
                  size: 110,
                  color: wash.withValues(alpha: .45),
                ),
              ),
              Positioned(
                right: 18,
                bottom: -20,
                child: _PastelBlob(
                  size: 54,
                  color: tone.withValues(alpha: .07),
                ),
              ),
              Positioned(
                right: -8,
                top: 28,
                child: CustomPaint(
                  size: const Size(72, 72),
                  painter: _SoftArcPainter(
                    color: tone.withValues(alpha: .08),
                  ),
                ),
              ),
            ] else
              Positioned(
                left: 0,
                top: 0,
                bottom: 0,
                child: Container(
                  width: 3,
                  color: tone.withValues(alpha: .45),
                ),
              ),
            Padding(
              padding: EdgeInsets.all(padding),
              child: child,
            ),
          ],
        ),
      ),
    );

    if (onTap == null) return shell;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: shell,
      ),
    );
  }
}

class _PastelBlob extends StatelessWidget {
  const _PastelBlob({required this.size, required this.color});
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) => IgnorePointer(
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(
              colors: [
                color,
                color.withValues(alpha: 0),
              ],
            ),
          ),
        ),
      );
}

class _SoftArcPainter extends CustomPainter {
  _SoftArcPainter({required this.color});
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 18
      ..strokeCap = StrokeCap.round;
    final rect = Offset.zero & size;
    canvas.drawArc(rect.inflate(8), 0.9, 1.6, false, paint);
  }

  @override
  bool shouldRepaint(covariant _SoftArcPainter oldDelegate) =>
      oldDelegate.color != color;
}

class SurfaceCard extends StatelessWidget {
  const SurfaceCard({
    super.key,
    required this.child,
    this.padding = 12,
    this.accent,
    this.onTap,
  });

  final Widget child;
  final double padding;
  final Color? accent;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final tone = accent ?? Cx.blue;
    return PastelCardShell(
      accent: accent == null
          ? (dark ? darkMuted : const Color(0xFF9AA3B2))
          : tone,
      soft: accent == null
          ? (dark ? darkPanelElevated : const Color(0xFFF3F5F8))
          : (dark
              ? Color.lerp(darkPanel, tone, .18)
              : Color.lerp(Colors.white, tone, .12)),
      padding: padding,
      onTap: onTap,
      child: child,
    );
  }
}

/// Partners-module card language — cool ledger panels (not dashboard pastels).
/// Left accent rail, geometric hatch watermark, cool slate wash.
class PartnerCardShell extends StatelessWidget {
  const PartnerCardShell({
    super.key,
    required this.child,
    this.accent,
    this.padding = 12,
    this.width,
    this.height,
    this.onTap,
    this.borderRadius,
  });

  final Widget child;
  final Color? accent;
  final double padding;
  final double? width;
  final double? height;
  final VoidCallback? onTap;
  final BorderRadius? borderRadius;

  static const _slate = Color(0xFF5B6574);
  static const _panel = Color(0xFFF8F9FB);
  static const _panelEdge = Color(0xFFE6E9EF);

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final tone = accent ?? _slate;
    final radius = borderRadius ?? Cx.brLg;

    final shell = Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        borderRadius: radius,
        border: Border.all(
          color: dark ? darkEdge : _panelEdge,
        ),
        color: dark ? darkPanelElevated : null,
        gradient: dark
            ? null
            : LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Colors.white,
                  _panel,
                  Color.lerp(_panel, tone, .06)!,
                ],
                stops: const [0, .55, 1],
              ),
        boxShadow: dark ? const [] : Cx.softShadowFor(context),
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Stack(
          children: [
            if (!dark) ...[
              Positioned.fill(
                child: CustomPaint(
                  painter: _PartnerHatchPainter(
                    color: tone.withValues(alpha: .045),
                  ),
                ),
              ),
              Positioned(
                right: -18,
                top: -22,
                child: Transform.rotate(
                  angle: .6,
                  child: Container(
                    width: 72,
                    height: 72,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: tone.withValues(alpha: .12),
                        width: 1.2,
                      ),
                    ),
                  ),
                ),
              ),
              Positioned(
                left: 0,
                right: 0,
                top: 0,
                child: Container(
                  height: 3,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        tone.withValues(alpha: .85),
                        tone.withValues(alpha: .15),
                        Colors.transparent,
                      ],
                    ),
                  ),
                ),
              ),
            ],
                                                                                
            Positioned(
              left: 0,
              top: 0,
              bottom: 0,
              child: Container(
                width: dark ? 3 : 4,
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      tone.withValues(alpha: dark ? .7 : 1),
                      tone.withValues(alpha: dark ? .25 : .35),
                    ],
                  ),
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(
                padding + 4,
                padding,
                padding,
                padding,
              ),
              child: child,
            ),
          ],
        ),
      ),
    );

    if (onTap == null) return shell;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: shell,
      ),
    );
  }
}

class _PartnerHatchPainter extends CustomPainter {
  _PartnerHatchPainter({required this.color});
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 1
      ..style = PaintingStyle.stroke;
    const step = 14.0;
    for (double x = -size.height; x < size.width + size.height; x += step) {
      canvas.drawLine(
        Offset(x, 0),
        Offset(x + size.height, size.height),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _PartnerHatchPainter oldDelegate) =>
      oldDelegate.color != color;
}

/// Convenience Partners surface (filters, KPI, detail panels).
class PartnerSurfaceCard extends StatelessWidget {
  const PartnerSurfaceCard({
    super.key,
    required this.child,
    this.padding = 12,
    this.accent,
    this.onTap,
  });

  final Widget child;
  final double padding;
  final Color? accent;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => PartnerCardShell(
        accent: accent ?? const Color(0xFF5B6574),
        padding: padding,
        onTap: onTap,
        child: child,
      );
}

/// Orders-module card language — Partner-inspired cool slate palette with a
/// subtle blue commerce accent and quiet ticket cue (high contrast, calm).
class OrderCardShell extends StatelessWidget {
  const OrderCardShell({
    super.key,
    required this.child,
    this.accent,
    this.padding = 12,
    this.width,
    this.height,
    this.onTap,
    this.borderRadius,
  });

  final Widget child;
  final Color? accent;
  final double padding;
  final double? width;
  final double? height;
  final VoidCallback? onTap;
  final BorderRadius? borderRadius;

  static const _slate = Color(0xFF5B6574);
  static const _panel = Color(0xFFF8F9FB);
  static const _panelEdge = Color(0xFFE6E9EF);
  static const _ordersBlue = Color(0xFF4A6FA5);

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final tone = accent ?? _ordersBlue;
    final radius = borderRadius ?? Cx.brLg;

    final shell = Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        borderRadius: radius,
        border: Border.all(
          color: dark ? darkEdge : _panelEdge,
        ),
        color: dark ? darkPanelElevated : null,
        gradient: dark
            ? null
            : LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Colors.white,
                  _panel,
                  Color.lerp(_panel, tone, .045)!,
                ],
                stops: const [0, .62, 1],
              ),
        boxShadow: dark ? const [] : Cx.softShadowFor(context),
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Stack(
          children: [
            if (!dark) ...[
              Positioned.fill(
                child: CustomPaint(
                  painter: _PartnerHatchPainter(
                    color: _slate.withValues(alpha: .022),
                  ),
                ),
              ),
              Positioned(
                right: 8,
                top: 14,
                bottom: 14,
                child: SizedBox(
                  width: 2,
                  child: CustomPaint(
                    painter: _OrderPerforationPainter(
                      color: _slate.withValues(alpha: .16),
                    ),
                  ),
                ),
              ),
              Positioned(
                right: -28,
                bottom: -32,
                child: Container(
                  width: 96,
                  height: 96,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        tone.withValues(alpha: .08),
                        tone.withValues(alpha: 0),
                      ],
                    ),
                  ),
                ),
              ),
              Positioned(
                left: 0,
                right: 0,
                top: 0,
                child: Container(
                  height: 2.5,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        tone.withValues(alpha: .75),
                        tone.withValues(alpha: .12),
                        Colors.transparent,
                      ],
                    ),
                  ),
                ),
              ),
            ],
            Positioned(
              left: 0,
              top: 0,
              bottom: 0,
              child: Container(
                width: dark ? 3 : 3.5,
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      tone.withValues(alpha: dark ? .7 : 1),
                      tone.withValues(alpha: dark ? .25 : .28),
                    ],
                  ),
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(
                padding + 4,
                padding,
                padding + 6,
                padding,
              ),
              child: child,
            ),
          ],
        ),
      ),
    );

    if (onTap == null) return shell;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: shell,
      ),
    );
  }
}

class _OrderPerforationPainter extends CustomPainter {
  _OrderPerforationPainter({required this.color});
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 1.2
      ..strokeCap = StrokeCap.round;
    const gap = 8.0;
    for (double y = 0; y < size.height; y += gap) {
      canvas.drawLine(Offset(1, y), Offset(1, y + 2.8), paint);
    }
  }

  @override
  bool shouldRepaint(covariant _OrderPerforationPainter oldDelegate) =>
      oldDelegate.color != color;
}

class OrderSurfaceCard extends StatelessWidget {
  const OrderSurfaceCard({
    super.key,
    required this.child,
    this.padding = 12,
    this.accent,
    this.onTap,
  });

  final Widget child;
  final double padding;
  final Color? accent;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => OrderCardShell(
        accent: accent ?? const Color(0xFF4A6FA5),
        padding: padding,
        onTap: onTap,
        child: child,
      );
}

/// Profile-module card language — soft indigo identity panels with a bottom
/// accent bar (distinct from dashboard blobs, partner hatch, order tickets).
class ProfileCardShell extends StatelessWidget {
  const ProfileCardShell({
    super.key,
    required this.child,
    this.accent,
    this.padding = 12,
    this.onTap,
    this.borderRadius,
  });

  final Widget child;
  final Color? accent;
  final double padding;
  final VoidCallback? onTap;
  final BorderRadius? borderRadius;

  static const _indigo = Color(0xFF5B6C9A);
  static const _panel = Color(0xFFF7F8FC);
  static const _edge = Color(0xFFE4E7F0);

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final tone = accent ?? _indigo;
    final radius = borderRadius ?? Cx.brLg;

    final shell = Container(
      decoration: BoxDecoration(
        borderRadius: radius,
        border: Border.all(
          color: dark ? darkEdge : _edge,
        ),
        color: dark ? darkPanelElevated : null,
        gradient: dark
            ? null
            : LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Colors.white,
                  _panel,
                  Color.lerp(_panel, tone, .06)!,
                ],
                stops: const [0, .55, 1],
              ),
        boxShadow: dark
            ? const []
            : [
                BoxShadow(
                  color: tone.withValues(alpha: .07),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ],
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Stack(
          children: [
            if (!dark) ...[
              Positioned(
                left: -30,
                top: -40,
                child: Container(
                  width: 110,
                  height: 110,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        tone.withValues(alpha: .10),
                        tone.withValues(alpha: 0),
                      ],
                    ),
                  ),
                ),
              ),
              Positioned(
                right: -24,
                bottom: 10,
                child: Container(
                  width: 72,
                  height: 72,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: tone.withValues(alpha: .10),
                      width: 1.2,
                    ),
                  ),
                ),
              ),
            ],
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: Container(
                height: 3,
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Colors.transparent,
                      tone.withValues(alpha: dark ? .55 : .55),
                      tone.withValues(alpha: dark ? .2 : .15),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(padding, padding, padding, padding + 2),
              child: child,
            ),
          ],
        ),
      ),
    );

    if (onTap == null) return shell;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: shell,
      ),
    );
  }
}

class ProfileSurfaceCard extends StatelessWidget {
  const ProfileSurfaceCard({
    super.key,
    required this.child,
    this.padding = 12,
    this.accent,
    this.onTap,
  });

  final Widget child;
  final double padding;
  final Color? accent;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => ProfileCardShell(
        accent: accent ?? const Color(0xFF5B6C9A),
        padding: padding,
        onTap: onTap,
        child: child,
      );
}

/// Onboarding-module card language — warm cream panels with concentric rings
/// (distinct from dashboard pastels and partner ledger hatch).
class OnboardCardShell extends StatelessWidget {
  const OnboardCardShell({
    super.key,
    required this.child,
    this.accent,
    this.padding = 12,
    this.width,
    this.height,
    this.onTap,
    this.borderRadius,
    this.selected = false,
  });

  final Widget child;
  final Color? accent;
  final double padding;
  final double? width;
  final double? height;
  final VoidCallback? onTap;
  final BorderRadius? borderRadius;
  final bool selected;

  static const _cream = Color(0xFFFFF8F5);
  static const _creamDeep = Color(0xFFF7EDE8);
  static const _edge = Color(0xFFE8DDD7);

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final tone = accent ?? brandRed;
    final radius = borderRadius ?? Cx.brLg;

    final shell = AnimatedContainer(
      duration: const Duration(milliseconds: 200),
      width: width,
      height: height,
      decoration: BoxDecoration(
        borderRadius: radius,
        border: Border.all(
          color: selected
              ? tone.withValues(alpha: .55)
              : (dark ? tone.withValues(alpha: .28) : _edge),
          width: selected ? 1.6 : 1,
        ),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: dark
              ? [
                  darkPanelElevated,
                  Color.lerp(darkPanel, tone, .09)!,
                  tone.withValues(alpha: selected ? .18 : .12),
                ]
              : selected
                  ? [
                      Colors.white,
                      Color.lerp(_cream, tone, .08)!,
                      Color.lerp(_creamDeep, tone, .10)!,
                    ]
                  : [
                      Colors.white,
                      _cream,
                      _creamDeep.withValues(alpha: .9),
                    ],
          stops: const [0, .5, 1],
        ),
        boxShadow: dark
            ? Cx.softShadowFor(context)
            : [
                BoxShadow(
                  color: tone.withValues(alpha: selected ? .12 : .05),
                  blurRadius: selected ? 16 : 12,
                  offset: const Offset(0, 5),
                ),
              ],
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Stack(
          children: [
            // Concentric soft rings (unique vs blobs / hatch).
            Positioned(
              right: -40,
              bottom: -48,
              child: CustomPaint(
                size: const Size(140, 140),
                painter: _OnboardRingsPainter(
                  color: tone.withValues(alpha: dark ? .16 : .10),
                ),
              ),
            ),
            Positioned(
              left: -28,
              top: -36,
              child: CustomPaint(
                size: const Size(96, 96),
                painter: _OnboardRingsPainter(
                  color: tone.withValues(alpha: dark ? .10 : .06),
                  rings: 3,
                ),
              ),
            ),
            // Soft bottom glow.
            Positioned(
              left: 24,
              right: 24,
              bottom: -18,
              child: Container(
                height: 36,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(40),
                  boxShadow: [
                    BoxShadow(
                      color: tone.withValues(alpha: dark ? .16 : .08),
                      blurRadius: 24,
                      spreadRadius: 2,
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.all(padding),
              child: child,
            ),
          ],
        ),
      ),
    );

    if (onTap == null) return shell;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: shell,
      ),
    );
  }
}

class _OnboardRingsPainter extends CustomPainter {
  _OnboardRingsPainter({required this.color, this.rings = 4});
  final Color color;
  final int rings;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    final maxR = size.shortestSide / 2;
    for (var i = 1; i <= rings; i++) {
      canvas.drawCircle(center, maxR * (i / rings), paint);
    }
  }

  @override
  bool shouldRepaint(covariant _OnboardRingsPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.rings != rings;
}

class OnboardSurfaceCard extends StatelessWidget {
  const OnboardSurfaceCard({
    super.key,
    required this.child,
    this.padding = 12,
    this.accent,
    this.onTap,
    this.selected = false,
  });

  final Widget child;
  final double padding;
  final Color? accent;
  final VoidCallback? onTap;
  final bool selected;

  @override
  Widget build(BuildContext context) => OnboardCardShell(
        accent: accent ?? brandRed,
        padding: padding,
        onTap: onTap,
        selected: selected,
        child: child,
      );
}

/// Circular soft arrow control used on dashboard cards.
