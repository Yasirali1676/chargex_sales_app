import 'package:material_ui/material_ui.dart';

import '../../constants/prospect_workflow.dart';
import '../../widgets/widgets.dart';

/// Status / type pill matching web Prospect badges, using app colors.
class LeadStatusPill extends StatelessWidget {
  const LeadStatusPill({super.key, required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final key = status.trim().toUpperCase();
    final color = switch (key) {
      'QUALIFIED' => Cx.green,
      'CONTACTED' || 'MEETING_SCHEDULED' || 'MEETING_COMPLETED' => Cx.blue,
      'INTERESTED' => const Color(0xFF0891B2),
      'NEGOTIATION' => Cx.orange,
      'ON_HOLD' => const Color(0xFFEA580C),
      'NOT_INTERESTED' || 'LOST' => brandRed,
      _ => const Color(0xFF64748B),
    };
    return _Pill(label: prospect_status_label(key), color: color);
  }
}

class LeadTypePill extends StatelessWidget {
  const LeadTypePill({super.key, required this.type});

  final String type;

  @override
  Widget build(BuildContext context) {
    final key = type.trim().toUpperCase();
    final color = switch (key) {
      'RETAILER' => Cx.blue,
      'DISTRIBUTOR' => Cx.green,
      'CORPORATE' => Cx.purple,
      'INSTALLER' => Cx.orange,
      _ => const Color(0xFF64748B),
    };
    return _Pill(label: prospect_type_label(key), color: color);
  }
}

class _Pill extends StatelessWidget {
  const _Pill({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .12),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.withValues(alpha: .25)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 10,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

String lead_display(String? value) {
  final text = (value ?? '').trim();
  return text.isEmpty ? '—' : text;
}

String lead_format_date(DateTime? value) {
  if (value == null) return '—';
  final local = value.toLocal();
  return shortDate(local);
}

String lead_format_datetime(DateTime? value) {
  if (value == null) return '—';
  final local = value.toLocal();
  final h = local.hour % 12 == 0 ? 12 : local.hour % 12;
  final m = local.minute.toString().padLeft(2, '0');
  final ampm = local.hour >= 12 ? 'pm' : 'am';
  return '${shortDate(local)}, ${h.toString().padLeft(2, '0')}:$m $ampm';
}

/// Compact section card used on lead detail.
class LeadSectionCard extends StatelessWidget {
  const LeadSectionCard({
    super.key,
    required this.title,
    required this.child,
    this.subtitle,
    this.trailing,
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return ProfileSurfaceCard(
      padding: 14,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  title.toUpperCase(),
                  style: TextStyle(
                    color: Cx.textMuted(context),
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.6,
                  ),
                ),
              ),
              ?trailing,
            ],
          ),
          if (subtitle != null && subtitle!.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              subtitle!,
              style: TextStyle(
                color: Cx.textMuted(context),
                fontSize: 11,
              ),
            ),
          ],
          const SizedBox(height: 10),
          child,
        ],
      ),
    );
  }
}

class LeadDetailRow extends StatelessWidget {
  const LeadDetailRow({
    super.key,
    required this.label,
    required this.value,
    this.mono = false,
    this.valueWidget,
  });

  final String label;
  final String value;
  final bool mono;
  final Widget? valueWidget;

  @override
  Widget build(BuildContext context) {
    final empty = value.trim().isEmpty || value.trim() == '—';
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 10,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.5,
            ),
          ),
          const SizedBox(height: 3),
          if (valueWidget != null)
            valueWidget!
          else
            Text(
              empty ? '—' : value,
              style: TextStyle(
                color: empty ? Cx.textMuted(context) : Cx.text(context),
                fontSize: mono ? 12 : 13,
                fontWeight: FontWeight.w600,
                fontFamily: mono ? 'monospace' : null,
                fontStyle: empty ? FontStyle.italic : FontStyle.normal,
              ),
            ),
        ],
      ),
    );
  }
}
