import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../constants/order_workflow.dart';
import '../../widgets/widgets.dart';

class OrderNote extends StatelessWidget {
  const OrderNote({super.key, required this.text});
  final String text;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: const Color(0xFFEAF1FF),
      borderRadius: BorderRadius.circular(12),
    ),
    child: Row(
      children: [
        const Icon(
          Icons.info_outline_rounded,
          color: Color(0xFF3D6DD8),
          size: 19,
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(color: Color(0xFF315C9E), fontSize: 11),
          ),
        ),
      ],
    ),
  );
}

class OrderEmpty extends StatelessWidget {
  const OrderEmpty({super.key});

  @override
  Widget build(BuildContext context) => OrderSurfaceCard(
    child: Column(
      children: [
        Icon(
          Icons.receipt_long_outlined,
          size: 34,
          color: Cx.textMuted(context),
        ),
        const SizedBox(height: 10),
        const Text(
          'No orders found',
          style: TextStyle(fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 4),
        Text(
          'Change the filters or create a purchase order.',
          style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
        ),
      ],
    ),
  );
}

/// Circle + bar — pixel-matched to web `WoBatteryProgress`.
/// Full: flex row, full-width bar. Compact: fixed ~96px bar column (screenshot).
class WoBatteryProgress extends StatelessWidget {
  const WoBatteryProgress({
    super.key,
    required this.completed,
    required this.total,
    this.compact = false,
    this.label,
    this.trailingLabel,
    this.progressOverride,
  });

  final int completed;
  final int total;
  final bool compact;
  final String? label;
  final String? trailingLabel;
  final double? progressOverride;

  // Web slate-600 / slate-700 equivalents from screenshot.
  static const _slate600 = Color(0xFF475569);
  static const _slate700 = Color(0xFF334155);
  static const _sky = Color(0xFF38BDF8);
  static const _emerald = Color(0xFF34D399);

  @override
  Widget build(BuildContext context) {
    final tot = math.max(0, total);
    final done = math.min(tot, math.max(0, completed));
    final progress = progressOverride != null
        ? progressOverride!.clamp(0.0, 1.0)
        : (tot == 0 ? 0.0 : done / tot);
    final pct = (progress * 100).round();

    // Web: ring/bar slate-600 at 0%, sky when partial, emerald at 100%.
    final ring = pct >= 100
        ? _emerald
        : pct > 0
            ? _sky
            : _slate600;
    final barFill = pct >= 100
        ? const Color(0xFF10B981)
        : pct > 0
            ? const Color(0xFF0EA5E9)
            : _slate600;
    // Track is always dark slate so 0% still reads as a solid bar (screenshot).
    final track = _slate700.withValues(alpha: 0.70);

    // Web: compact r=11 stroke=2.5; full r=14 stroke=3.
    final r = compact ? 11.0 : 14.0;
    final stroke = compact ? 2.5 : 3.0;
    final size = (r + stroke) * 2;
    final barHeight = compact ? 6.0 : 8.0; // h-1.5 / h-2

    final textCol = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                label ?? '$done/$tot batteries',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: compact ? 10 : 12,
                  fontWeight: FontWeight.w500,
                  color: compact ? Cx.textMuted(context) : Cx.text(context),
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ),
            if (!compact) ...[
              const SizedBox(width: 8),
              Text(
                trailingLabel ?? '$pct% complete',
                style: TextStyle(
                  fontSize: 10,
                  color: Cx.textMuted(context),
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ],
          ],
        ),
        SizedBox(height: compact ? 4 : 6),
        ClipRRect(
          borderRadius: BorderRadius.circular(99),
          child: SizedBox(
            width: double.infinity,
            height: barHeight,
            child: CustomPaint(
              painter: _BarPainter(
                progress: progress,
                trackColor: track,
                fillColor: barFill,
              ),
            ),
          ),
        ),
      ],
    );

    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        SizedBox(
          width: size,
          height: size,
          child: Stack(
            alignment: Alignment.center,
            children: [
              CustomPaint(
                size: Size.square(size),
                painter: _RingPainter(
                  progress: progress,
                  trackColor: _slate700.withValues(alpha: 0.80),
                  progressColor: ring,
                  strokeWidth: stroke,
                ),
              ),
              Text(
                '$pct%',
                style: TextStyle(
                  fontSize: compact ? 8 : 10,
                  fontWeight: FontWeight.w600,
                  fontFamily: 'monospace',
                  color: pct >= 100 ? _emerald : Cx.textMuted(context),
                  height: 1,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ],
          ),
        ),
        SizedBox(width: compact ? 8 : 10),
        // Web: compact = w-24 fixed; full = flex-1.
        if (compact)
          SizedBox(width: 96, child: textCol)
        else
          Expanded(child: textCol),
      ],
    );
  }
}

class _RingPainter extends CustomPainter {
  _RingPainter({
    required this.progress,
    required this.trackColor,
    required this.progressColor,
    required this.strokeWidth,
  });

  final double progress;
  final Color trackColor;
  final Color progressColor;
  final double strokeWidth;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (math.min(size.width, size.height) - strokeWidth) / 2;
    final track = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round;
    final prog = Paint()
      ..color = progressColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(center, radius, track);
    if (progress <= 0) return;
    final sweep = 2 * math.pi * progress.clamp(0.0, 1.0);
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius),
      -math.pi / 2,
      sweep,
      false,
      prog,
    );
  }

  @override
  bool shouldRepaint(covariant _RingPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.trackColor != trackColor ||
      oldDelegate.progressColor != progressColor ||
      oldDelegate.strokeWidth != strokeWidth;
}

class _BarPainter extends CustomPainter {
  _BarPainter({
    required this.progress,
    required this.trackColor,
    required this.fillColor,
  });

  final double progress;
  final Color trackColor;
  final Color fillColor;

  @override
  void paint(Canvas canvas, Size size) {
    final radius = Radius.circular(size.height);
    final track = RRect.fromRectAndRadius(Offset.zero & size, radius);
    canvas.drawRRect(track, Paint()..color = trackColor);
    final width = size.width * progress.clamp(0.0, 1.0);
    if (width <= 0) return;
    final fill = RRect.fromRectAndRadius(
      Rect.fromLTWH(0, 0, width, size.height),
      radius,
    );
    canvas.drawRRect(fill, Paint()..color = fillColor);
  }

  @override
  bool shouldRepaint(covariant _BarPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.trackColor != trackColor ||
      oldDelegate.fillColor != fillColor;
}

class OrderSourceBadge extends StatelessWidget {
  const OrderSourceBadge(this.label, {super.key});
  final String label;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    const purple = Color(0xFF8B5CF6);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: purple.withValues(alpha: dark ? .22 : .10),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: purple.withValues(alpha: dark ? .35 : .18)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: dark ? const Color(0xFFC4B5FD) : purple,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class OrderStateBadge extends StatelessWidget {
  const OrderStateBadge(this.label, {super.key});
  final String label;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final accent = order_state_accent(label);
    final soft = dark
        ? Color.lerp(accent, Colors.white, .35)!
        : accent;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: dark ? .22 : .10),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: accent.withValues(alpha: dark ? .35 : .18)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: soft,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

/// Plain bordered panel used for Factory Pulse graphs (screenshot parity —
/// no hatch / perforation from [OrderSurfaceCard]).
class FactoryPulseCard extends StatelessWidget {
  const FactoryPulseCard({
    super.key,
    required this.child,
    this.padding = 14,
    this.color,
  });

  final Widget child;
  final double padding;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(padding),
      decoration: BoxDecoration(
        color: color ??
            (dark ? darkPanelElevated : Colors.white),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: dark ? darkEdge : const Color(0xFFE5E7EB),
        ),
      ),
      child: child,
    );
  }
}
