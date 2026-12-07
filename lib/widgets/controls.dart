import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

class SoftArrowButton extends StatelessWidget {
  const SoftArrowButton({
    super.key,
    required this.color,
    this.onTap,
    this.size = 26,
  });

  final Color color;
  final VoidCallback? onTap;
  final double size;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    return Material(
      color: dark
          ? Color.lerp(darkPanelElevated, color, .22)
          : color.withValues(alpha: .14),
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: SizedBox(
          width: size,
          height: size,
          child: Icon(
            Icons.arrow_forward_rounded,
            size: size * 0.48,
            color: color,
          ),
        ),
      ),
    );
  }
}

class AccentIconBox extends StatelessWidget {
  const AccentIconBox({
    super.key,
    required this.icon,
    required this.color,
    this.soft,
    this.size = 32,
  });

  final IconData icon;
  final Color color;
  final Color? soft;
  final double size;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final wash = soft ?? color.withValues(alpha: dark ? .22 : .14);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: dark ? Color.lerp(darkPanelElevated, color, .18) ?? wash : wash,
        borderRadius: BorderRadius.circular(size * 0.32),
        border: dark
            ? Border.all(color: color.withValues(alpha: .22))
            : null,
      ),
      child: Icon(icon, color: color, size: size * 0.48),
    );
  }
}

class StatusPill extends StatelessWidget {
  const StatusPill(this.label, {super.key});
  final String label;

  @override
  Widget build(BuildContext context) {
    final color = switch (label.toLowerCase()) {
      'approved' ||
      'kyc approved' ||
      'active' ||
      'delivered' ||
      'closed' ||
      'completed' ||
      'phone verified' ||
      'verified' =>
        Cx.green,
      'submitted' ||
      'under review' ||
      'dispatched' ||
      'in progress' ||
      'sent to factory' ||
      'invoiced' ||
      'allocated' ||
      'ready to dispatch' ||
      'pending' ||
      'preparing' ||
      'gate passed' ||
      'partially delivered' =>
        Cx.blue,
      'on hold' ||
      'onboarding' ||
      'phone pending' ||
      'phone not verified' ||
      'kyc not approved' ||
      'no credit' ||
      'not verified' =>
        Cx.orange,
      'rejected' || 'cancelled' || 'inactive' || 'returned' => brandRed,
      'draft' => const Color(0xFF64748B),
      _ => const Color(0xFF697386),
    };
    final dark = Cx.isDark(context);
    final pill = dark
        ? Color.lerp(color, Colors.white, .18) ?? color
        : color;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: pill.withValues(alpha: dark ? .18 : .10),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: pill.withValues(alpha: dark ? .32 : .18)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: pill,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class LiveApiNotice extends StatelessWidget {
  const LiveApiNotice({super.key});

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
      decoration: BoxDecoration(
        color: dark
            ? const Color(0xFF4A6FA5).withValues(alpha: .18)
            : Cx.blueSoft,
        borderRadius: Cx.brMd,
        border: Border.all(
          color: dark
              ? const Color(0xFF4A6FA5).withValues(alpha: .35)
              : Cx.sky.withValues(alpha: .7),
        ),
      ),
      child: Row(
        children: [
          Icon(                           
            Icons.cloud_done_outlined,
            color: dark ? const Color(0xFF9BB7E8) : Cx.blue,
            size: 16,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Live portal API · sales.chargex.pk',
              style: TextStyle(
                color: dark ? const Color(0xFFC5D6F5) : const Color(0xFF1F5FAE),
                fontSize: 11,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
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
      padding: const EdgeInsets.only(bottom: 12),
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
                FocusScope.of(context).unfocus();
                onTap!();
              },
        maxLines: maxLines,
        obscureText: obscureText,
        decoration: Cx.fieldDecoration(
          context,
          label: label,
          hint: hint,
          suffix: suffix,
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
        height: 35,
        width: double.infinity,
        child: FilledButton.icon(
          onPressed: enabled ? onPressed : null,
          icon: Icon(icon ?? Icons.arrow_forward_rounded, size: 16),
          label: Text(
            label,
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
          ),
          style: FilledButton.styleFrom(
            backgroundColor: brandRed,
            foregroundColor: Colors.white,
            elevation: 0,
            shape: RoundedRectangleBorder(borderRadius: Cx.brMd),
          ),
        ),
      );
}

/// Option row for [CxSelectField] — matches overflow-menu styling.
class CxSelectOption<T> {
  const CxSelectOption({
    required this.value,
    required this.label,
    this.icon,
    this.subtitle,
  });

  final T value;
  final String label;
  final IconData? icon;
  final String? subtitle;
}

/// Compact, modern form select — rounded menu panel, optional icons, clear field.
class CxSelectField<T> extends StatelessWidget {
  const CxSelectField({
    super.key,
    required this.label,
    required this.items,
    required this.onChanged,
    this.value,
    this.hint,
    this.helperText,
    this.validator,
    this.enabled = true,
    this.isExpanded = true,
  });

  final String label;
  final String? hint;
  final String? helperText;
  final String? Function(T?)? validator;
  final T? value;
  final List<CxSelectOption<T>> items;
  final ValueChanged<T?>? onChanged;
  final bool enabled;
  final bool isExpanded;

  static const _menuRadius = 14.0;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final menuBg = dark ? darkPanelElevated : Colors.white;
    final menuEdge = dark ? darkEdge : const Color(0xFFE6E9EF);

    final hasValue = items.any((o) => o.value == value);
    final effectiveValue = hasValue ? value : null;

    if (items.isEmpty) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 4),
        child: InputDecorator(
          decoration: Cx.fieldDecoration(
            context,
            label: label,
            hint: hint ?? 'No options',
          ).copyWith(
            helperText: helperText,
            helperMaxLines: 3,
            helperStyle: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 11,
              height: 1.3,
            ),
          ),
          child: Text(
            hint ?? 'No options',
            style: TextStyle(color: Cx.textMuted(context), fontSize: 14),
          ),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: DropdownButtonFormField<T>(
        key: ValueKey('${label}_${items.length}_$effectiveValue'),
        initialValue: effectiveValue,
        isExpanded: isExpanded,
        isDense: true,
        icon: Icon(
          Icons.keyboard_arrow_down_rounded,
          color: Cx.textMuted(context),
          size: 20,
        ),
        borderRadius: BorderRadius.circular(_menuRadius),
        dropdownColor: menuBg,
        menuMaxHeight: 320,
        style: TextStyle(
          color: Cx.text(context),
          fontWeight: FontWeight.w600,
          fontSize: 14,
        ),
        decoration: Cx.fieldDecoration(
          context,
          label: label,
          hint: hint,
        ).copyWith(
          helperText: helperText,
          helperMaxLines: 3,
          helperStyle: TextStyle(
            color: Cx.textMuted(context),
            fontSize: 11,
            height: 1.3,
          ),
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        ),
        selectedItemBuilder: (context) => [
          for (final option in items)
            Align(
              alignment: Alignment.centerLeft,
              child: Text(
                option.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: Cx.text(context),
                  fontWeight: FontWeight.w600,
                  fontSize: 14,
                ),
              ),
            ),
        ],
        items: [
          for (final option in items)
            DropdownMenuItem<T>(
              value: option.value,
              child: _CxSelectMenuRow(
                label: option.label,
                icon: option.icon,
                subtitle: option.subtitle,
                selected: option.value == effectiveValue,
                menuEdge: menuEdge,
              ),
            ),
        ],
        onChanged: enabled ? onChanged : null,
      ),
    );
  }
}

class _CxSelectMenuRow extends StatelessWidget {
  const _CxSelectMenuRow({
    required this.label,
    required this.selected,
    required this.menuEdge,
    this.icon,
    this.subtitle,
  });

  final String label;
  final IconData? icon;
  final String? subtitle;
  final bool selected;
  final Color menuEdge;

  @override
  Widget build(BuildContext context) {
    final accent = selected ? brandRed : Cx.textMuted(context);
    final titleColor = selected ? brandRed : Cx.text(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          if (icon != null) ...[
            Container(
              width: 28,
              height: 28,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: selected
                    ? brandRed.withValues(alpha: Cx.isDark(context) ? .2 : .1)
                    : (Cx.isDark(context)
                        ? darkPanel
                        : const Color(0xFFF3F5F8)),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: selected
                      ? brandRed.withValues(alpha: .35)
                      : menuEdge,
                ),
              ),
              child: Icon(icon, size: 15, color: Colors.red,),
            ),
            const SizedBox(width: 10),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: titleColor,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                    fontSize: 13,
                    height: 1.2,
                  ),
                ),
                if (subtitle != null && subtitle!.isNotEmpty)
                  Text(
                    subtitle!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 11,
                      height: 1.2,
                    ),
                  ),
              ],
            ),
          ),
          if (selected)
            Icon(
              Icons.check_rounded,
              size: 16,
              color: brandRed.withValues(alpha: .9),
            ),
        ],
      ),
    );
  }
}

String money(double value) =>
    'PKR ${value.toStringAsFixed(0).replaceAllMapped(
          RegExp(r'\B(?=(\d{3})+(?!\d))'),
          (match) => ',',
        )}';

/// Compact PKR for tight KPI tiles (e.g. PKR 11M / PKR 1.2K).
String moneyCompact(num? value) {
  if (value == null || value.isNaN) return '—';
  final amount = value.toDouble();
  final abs = amount.abs();
  if (abs >= 1000000) {
    final millions = amount / 1000000;
    final digits = millions.abs() >= 10 ? 0 : 1;
    final text = millions
        .toStringAsFixed(digits)
        .replaceAll(RegExp(r'\.0$'), '');
    return 'PKR ${text}M';
  }
  if (abs >= 1000) {
    final thousands = amount / 1000;
    final digits = thousands.abs() >= 10 ? 0 : 1;
    final text = thousands
        .toStringAsFixed(digits)
        .replaceAll(RegExp(r'\.0$'), '');
    return 'PKR ${text}K';
  }
  return money(amount);
}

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
