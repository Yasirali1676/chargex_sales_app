import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

class SoftPageBackground extends StatelessWidget {
  const SoftPageBackground({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    if (dark) {
      return Stack(
        children: [
          const Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    darkPage,
                    Color(0xFF121722),
                    Color(0xFF15101A),
                    darkPage,
                  ],
                  stops: [0, .32, .68, 1],
                ),
              ),
            ),
          ),
          Positioned(
            top: -80,
            right: -50,
            child: _Blob(
              color: brandRed.withValues(alpha: .10),
              size: 200,
            ),
          ),
          Positioned(
            top: 160,
            left: -90,
            child: _Blob(
              color: const Color(0xFF4A6FA5).withValues(alpha: .12),
              size: 190,
            ),
          ),
          Positioned(
            bottom: 60,
            right: -60,
            child: _Blob(
              color: const Color(0xFF5B6C9A).withValues(alpha: .14),
              size: 170,
            ),
          ),
          Positioned.fill(
            child: DefaultTextStyle.merge(
              style: const TextStyle(color: darkInk),
              child: child,
            ),
          ),
        ],
      );
    }
    return Stack(
      children: [
        Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  pageColor,
                  Cx.blueSoft.withValues(alpha: .55),
                  pageColor,
                  Cx.pinkSoft.withValues(alpha: .35),
                ],
                stops: const [0, .28, .62, 1],
              ),
            ),
          ),
        ),
        Positioned(
          top: -60,
          right: -40,
          child: _Blob(color: Cx.sky.withValues(alpha: .35), size: 180),
        ),
        Positioned(
          top: 120,
          left: -70,
          child: _Blob(color: Cx.peach.withValues(alpha: .28), size: 160),
        ),
        Positioned(
          bottom: 80,
          right: -50,
          child: _Blob(color: Cx.purpleSoft.withValues(alpha: .55), size: 150),
        ),
        Positioned.fill(
          child: DefaultTextStyle.merge(
            style: const TextStyle(color: ink),
            child: child,
          ),
        ),
      ],
    );
  }
}

class _Blob extends StatelessWidget {
  const _Blob({required this.color, required this.size});
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => IgnorePointer(
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: color,
          ),
        ),
      );
}

/// ChargeX mark on a light, soft tile (no dark background).
