import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import 'brand_assets.dart';

class ChargeXLogo extends StatelessWidget {
  const ChargeXLogo({
    super.key,
    this.size = 72,
    this.border_radius = 18,
    this.show_shadow = true,
  });

  final double size;
  final double border_radius;
  final bool show_shadow;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: dark ? darkPanelElevated : Colors.white,
        borderRadius: BorderRadius.circular(border_radius),
        border: Border.all(color: dark ? darkEdge : const Color(0xFFE8EAEF)),
        boxShadow: show_shadow ? Cx.softShadowFor(context) : null,
      ),
      clipBehavior: Clip.antiAlias,
      padding: EdgeInsets.all(size * 0.12),
      child: Image.asset(
        BrandAssets.icon_light,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.high,
        errorBuilder: (context, error, stackTrace) => Icon(
          Icons.bolt_rounded,
          color: brandRed,
          size: size * 0.45,
        ),
      ),
    );
  }
}

/// Compact row mark + wordmark for app bars / headers.
class ChargeXBrandRow extends StatelessWidget {
  const ChargeXBrandRow({
    super.key,
    this.logo_size = 36,
    this.title = 'ChargeX Sales',
    this.subtitle,
  });

  final double logo_size;
  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          ChargeXLogo(
            size: logo_size,
            border_radius: logo_size * 0.28,
            show_shadow: false,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
            Text(
              title,
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.2,
                        color: Cx.text(context),
                      ),
            ),
            if (subtitle != null) ...[
              const SizedBox(height: 2),
              Text(
                subtitle!,
                style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
              ),
            ],
              ],
            ),
          ),
        ],
      );
}

/// Compact, theme-aware app bar used across push screens.
