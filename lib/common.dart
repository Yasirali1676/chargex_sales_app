import 'package:material_ui/material_ui.dart';

const brandRed = Color(0xFFD52B32);
const ink = Color(0xFF20232B);
const mutedInk = Color(0xFF747B88);
const pageColor = Color(0xFFF6F7F9);

/// Canonical ChargeX brand asset paths.
class BrandAssets {
  BrandAssets._();

  /// Full-bleed mark (black plate) — launcher / adaptive icons only.
  static const String icon = 'assets/branding/chargex_icon.png';

  /// Transparent mark for light in-app surfaces.
  static const String icon_light = 'assets/branding/chargex_icon_light.png';
}

/// ChargeX mark on a light, soft tile (no dark background).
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
    final scheme = Theme.of(context).colorScheme;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(border_radius),
        border: Border.all(
          color: scheme.outlineVariant.withValues(alpha: .55),
        ),
        boxShadow: show_shadow
            ? [
                BoxShadow(
                  color: brandRed.withValues(alpha: .10),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ]
            : null,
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
              ),
            ),
            if (subtitle != null) ...[
              const SizedBox(height: 2),
              Text(
                subtitle!,
                style: const TextStyle(color: mutedInk, fontSize: 12),
              ),
            ],
          ],
        ),
      ),
    ],
  );
}

class PageTitle extends StatelessWidget {
  const PageTitle({
    super.key,
    required this.title,
    this.subtitle,
    this.action,
  });

  final String title;
  final String? subtitle;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.w800,
                color: Theme.of(context).colorScheme.onSurface,
              ),
            ),
            if (subtitle != null) ...[
              const SizedBox(height: 4),
              Text(
                subtitle!,
                style: const TextStyle(color: mutedInk, fontSize: 13),
              ),
            ],
          ],
        ),
      ),
      ?action,
    ],
  );
}

class SectionHeading extends StatelessWidget {
  const SectionHeading(this.title, {super.key, this.action, this.onTap});

  final String title;
  final String? action;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Text(
          title,
          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
        ),
      ),
      if (action != null)
        TextButton(onPressed: onTap, child: Text(action!)),
    ],
  );
}

class SurfaceCard extends StatelessWidget {
  const SurfaceCard({super.key, required this.child, this.padding = 16});

  final Widget child;
  final double padding;

  @override
  Widget build(BuildContext context) => Container(
    padding: EdgeInsets.all(padding),
    decoration: BoxDecoration(
      color: Theme.of(context).cardColor,
      borderRadius: BorderRadius.circular(18),
      border: Border.all(
        color: Theme.of(context).dividerColor.withValues(alpha: .45),
      ),
      boxShadow: [
        BoxShadow(
          color: Colors.black.withValues(alpha: .025),
          blurRadius: 16,
          offset: const Offset(0, 5),
        ),
      ],
    ),
    child: child,
  );
}

class StatusPill extends StatelessWidget {
  const StatusPill(this.label, {super.key});
  final String label;

  @override
  Widget build(BuildContext context) {
    final color = switch (label.toLowerCase()) {
      'approved' || 'active' || 'delivered' || 'closed' => const Color(
        0xFF23865A,
      ),
      'submitted' || 'under review' || 'dispatched' => const Color(0xFF3676C8),
      'on hold' || 'onboarding' => const Color(0xFFB7791F),
      'rejected' || 'cancelled' => brandRed,
      _ => const Color(0xFF697386),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .10),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        label,
        style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class LiveApiNotice extends StatelessWidget {
  const LiveApiNotice({super.key});

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
    decoration: BoxDecoration(
      color: const Color(0xFFEAF4FF),
      borderRadius: BorderRadius.circular(12),
      border: Border.all(color: const Color(0xFFB7D4F5)),
    ),
    child: const Row(
      children: [
        Icon(Icons.cloud_done_outlined, color: Color(0xFF1F5FAE), size: 17),
        SizedBox(width: 8),
        Expanded(
          child: Text(
            'Live portal API · sales.chargex.pk',
            style: TextStyle(color: Color(0xFF1F5FAE), fontSize: 11),
          ),
        ),
      ],
    ),
  );
}

/// Kept for any remaining references during migration.
class DemoNotice extends LiveApiNotice {
  const DemoNotice({super.key});
}

class AppField extends StatelessWidget {
  const AppField({
    super.key,
    required this.label,
    this.hint,
    this.controller,
    this.validator,
    this.keyboardType,
    this.readOnly = false,
    this.onTap,
    this.suffix,
    this.maxLines = 1,
    this.obscureText = false,
  });

  final String label;
  final String? hint;
  final TextEditingController? controller;
  final String? Function(String?)? validator;
  final TextInputType? keyboardType;
  final bool readOnly;
  final VoidCallback? onTap;
  final Widget? suffix;
  final int maxLines;
  final bool obscureText;

  @override
  Widget build(BuildContext context) {
    final isPicker = readOnly && onTap != null;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: TextFormField(
        controller: controller,
        validator: validator,
        keyboardType: keyboardType,
        readOnly: readOnly,
        showCursor: !isPicker,
        enableInteractiveSelection: !isPicker,
        onTap: onTap == null
            ? null
            : () {
                // Keep focus from swallowing the first tap on mobile pickers.
                FocusScope.of(context).unfocus();
                onTap!();
              },
        maxLines: maxLines,
        obscureText: obscureText,
        decoration: InputDecoration(
          labelText: label,
          hintText: hint,
          suffixIcon: suffix,
          filled: true,
          fillColor: Theme.of(context).colorScheme.surface,
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(13),
            borderSide: BorderSide(color: Theme.of(context).dividerColor),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(13),
            borderSide: BorderSide(color: Theme.of(context).dividerColor),
          ),
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 14,
            vertical: 15,
          ),
        ),
      ),
    );
  }
}

class PrimaryButton extends StatelessWidget {
  const PrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.enabled = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool enabled;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 52,
    width: double.infinity,
    child: FilledButton.icon(
      onPressed: enabled ? onPressed : null,
      icon: Icon(icon ?? Icons.arrow_forward_rounded, size: 18),
      label: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
      style: FilledButton.styleFrom(
        backgroundColor: brandRed,
        foregroundColor: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    ),
  );
}

String money(double value) => 'PKR ${value.toStringAsFixed(0).replaceAllMapped(
  RegExp(r'\B(?=(\d{3})+(?!\d))'),
  (match) => ',',
)}';

String shortDate(DateTime date) =>
    '${date.day.toString().padLeft(2, '0')} ${_month(date.month)} ${date.year}';

String _month(int month) => const [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
][month - 1];
