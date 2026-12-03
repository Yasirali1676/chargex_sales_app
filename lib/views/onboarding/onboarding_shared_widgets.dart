import 'package:material_ui/material_ui.dart';

import '../../widgets/widgets.dart';

class OnboardStepIndicator extends StatelessWidget {
  /// Prefer [total] + [current]. Legacy [step] kept for [KycFormScreen].
  const OnboardStepIndicator({super.key, this.total, this.current, this.step});
  final int? total;
  final int? current;
  final int? step;

  @override
  Widget build(BuildContext context) {
    final steps = (total ?? 3) < 1 ? 1 : (total ?? 3);
    final active = current ?? step ?? 1;
    return Row(
      children: [
        for (var index = 1; index <= steps; index++) ...[
          Expanded(
            child: Container(
              height: 5,
              decoration: BoxDecoration(
                color: index <= active ? brandRed : const Color(0xFFE1E4E9),
                borderRadius: BorderRadius.circular(8),
              ),
            ),
          ),
          if (index < steps) const SizedBox(width: 7),
        ],
      ],
    );
  }
}


class OnboardNoticeCard extends StatelessWidget {
  const OnboardNoticeCard({super.key, required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(
          color: const Color(0xFFFFF6E5),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFF4DDA8)),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 19, color: const Color(0xFF956300)),
            const SizedBox(width: 9),
            Expanded(
              child: Text(
                text,
                style: const TextStyle(
                  color: Color(0xFF775300),
                  fontSize: 12,
                  height: 1.45,
                ),
              ),
            ),
          ],
        ),
      );
}

