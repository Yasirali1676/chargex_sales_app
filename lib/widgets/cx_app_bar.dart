import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

class CxAppBar extends StatelessWidget implements PreferredSizeWidget {
  const CxAppBar({
    super.key,
    required this.title,
    this.subtitle,
    this.leading,
    this.actions,
    this.onBack,
    this.showBack,
    this.centerTitle = false,
    this.bottom,
  });

  final String title;
  final String? subtitle;
  final Widget? leading;
  final List<Widget>? actions;
  final VoidCallback? onBack;
  final bool? showBack;
  final bool centerTitle;
  final PreferredSizeWidget? bottom;

  static const double toolbarHeight = 52;

  @override
  Size get preferredSize => Size.fromHeight(
        toolbarHeight + (bottom?.preferredSize.height ?? 0) + 1,
      );

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final canPop = Navigator.of(context).canPop();
    final useBack = showBack ?? (leading == null && canPop);
    final edge = dark ? darkEdge : const Color(0xFFE8EAEF);

    return AppBar(
      toolbarHeight: toolbarHeight,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      backgroundColor: dark ? darkPage : Colors.white,
      foregroundColor: Cx.text(context),
      centerTitle: centerTitle,
      titleSpacing: useBack || leading != null ? 0 : 16,
      leadingWidth: useBack || leading != null ? 52 : null,
      leading: leading ??
          (useBack
              ? Padding(
                  padding: const EdgeInsets.only(left: 8),
                  child: Center(
                    child: _AppBarIconButton(
                      icon: Icons.arrow_back_ios_new_rounded,
                      tooltip: 'Back',
                      onPressed: onBack ?? () => Navigator.of(context).maybePop(),
                    ),
                  ),
                )
              : null),
      title: subtitle == null
          ? Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: Cx.text(context),
                fontWeight: FontWeight.w800,
                fontSize: 17,
                letterSpacing: -0.25,
                height: 1.15,
              ),
            )
          : Column(
              crossAxisAlignment: centerTitle
                  ? CrossAxisAlignment.center
                  : CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: Cx.text(context),
                    fontWeight: FontWeight.w800,
                    fontSize: 16.5,
                    letterSpacing: -0.25,
                    height: 1.1,
                  ),
                ),
                const SizedBox(height: 1),
                Text(
                  subtitle!,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: Cx.textMuted(context),
                    fontWeight: FontWeight.w500,
                    fontSize: 11.5,
                    height: 1.1,
                  ),
                ),
              ],
            ),
      actions: [
        if (actions != null)
          for (final action in actions!)
            Padding(
              padding: const EdgeInsets.only(right: 4),
              child: action,
            ),
        const SizedBox(width: 8),
      ],
      bottom: PreferredSize(
        preferredSize: Size.fromHeight(
          (bottom?.preferredSize.height ?? 0) + 1,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ?bottom,
            Container(height: 1, color: edge),
          ],
        ),
      ),
    );
  }
}
            
class _AppBarIconButton extends StatelessWidget {
  const _AppBarIconButton({
    required this.icon,
    required this.onPressed,
    this.tooltip,
  });

  final IconData icon;
  final VoidCallback onPressed;
  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final button = Material(
      color: dark ? darkPanelElevated : const Color(0xFFF3F5F8),
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onPressed,
        child: SizedBox(
          width: 34,
          height: 34,
          child: Icon(
            icon,
            size: 16,
            color: Cx.text(context),
          ),
        ),
      ),
    );
    if (tooltip == null) return button;
    return Tooltip(message: tooltip!, child: button);
  }
}

/// Soft circular action button for app-bar trailing icons.
class CxAppBarAction extends StatelessWidget {
  const CxAppBarAction({
    super.key,
    required this.icon,
    required this.onPressed,
    this.tooltip,
    this.iconColor,
    this.size = 34,
    this.iconSize = 17,
  });

  final IconData icon;
  final VoidCallback? onPressed;
  final String? tooltip;
  final Color? iconColor;
  final double size;
  final double iconSize;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final enabled = onPressed != null;
    final tone = (iconColor ?? Cx.textMuted(context))
        .withValues(alpha: enabled ? 1 : .45);
    final fill = dark ? darkPanelElevated : const Color(0xFFF3F5F8);
    final border = iconColor == null
        ? Colors.transparent
        : tone.withValues(alpha: dark ? .35 : .22);

    final button = Material(
      color: fill,
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onPressed,
        child: Container(
          width: size,
          height: size,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: border, width: 1),
          ),
          child: Icon(icon, size: iconSize, color: tone),
        ),
      ),
    );
    if (tooltip == null) return button;
    return Tooltip(message: tooltip!, child: button);
  }
}

/// One row in [CxOverflowMenu].
class CxMenuItem {
  const CxMenuItem({
    required this.value,
    required this.label,
    this.icon,
    this.destructive = false,
  });

  final String value;
  final String label;
  final IconData? icon;
  final bool destructive;
}

/// Compact, modern overflow / “more” menu used across app bars.
class CxOverflowMenu extends StatelessWidget {
  const CxOverflowMenu({
    super.key,
    required this.items,
    required this.onSelected,
    this.tooltip = 'More',
    this.icon = Icons.more_horiz_rounded,
    this.margin = EdgeInsets.zero,
  });

  final List<CxMenuItem> items;
  final ValueChanged<String> onSelected;
  final String tooltip;
  final IconData icon;
  final EdgeInsetsGeometry margin;
                              
  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    return Padding(
      padding: margin,
      child: PopupMenuButton<String>(
        tooltip: tooltip,
        offset: const Offset(0, 40),
        elevation: 8,
        shadowColor: Colors.black.withValues(alpha: dark ? .45 : .12),
        color: dark ? darkPanelElevated : Colors.white,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(
            color: dark ? darkEdge : const Color(0xFFE6E9EF),
          ),
        ),
        padding: EdgeInsets.zero,
        constraints: const BoxConstraints(minWidth: 168, maxWidth: 220),
        onSelected: onSelected,
        itemBuilder: (context) => [
          for (var i = 0; i < items.length; i++) ...[
            if (i > 0 && items[i].destructive)
              const PopupMenuDivider(height: 8),
            PopupMenuItem<String>(
              value: items[i].value,
              height: 40,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: _CxMenuRow(item: items[i]),
            ),
          ],
        ],
        child: Material(
          color: dark ? darkPanelElevated : const Color(0xFFF3F5F8),
          shape: const CircleBorder(),
          child: SizedBox(
            width: 34,
            height: 34,
            child: Icon(icon, size: 17, color: Cx.textMuted(context)),
          ),
        ),
      ),
    );
  }
}
          
class _CxMenuRow extends StatelessWidget {
  const _CxMenuRow({required this.item});
  final CxMenuItem item;

  @override
  Widget build(BuildContext context) {
    final color = item.destructive ? brandRed : Cx.text(context);
    final muted = item.destructive
        ? brandRed.withValues(alpha: .85)
        : Cx.textMuted(context);
    return Row(
      children: [
        if (item.icon != null) ...[
          Icon(item.icon, size: 17, color: muted),
          const SizedBox(width: 10),
        ],
        Expanded(
          child: Text(
            item.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: color,
              fontWeight: FontWeight.w600,
              fontSize: 13,
              height: 1.2,
            ),
          ),
        ),
      ],
    );
  }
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
                        color: Cx.text(context),
                        letterSpacing: -0.3,
                      ),
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    subtitle!,
                    style: TextStyle(color: Cx.textMuted(context), fontSize: 13),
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
          Container(
            width: 4,
            height: 18,
            decoration: BoxDecoration(
              color: brandRed,
              borderRadius: BorderRadius.circular(4),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              title,
              style: TextStyle(
                fontWeight: FontWeight.w800,
                fontSize: 16,
                color: Cx.text(context),
                letterSpacing: -0.2,
              ),
            ),
          ),
          if (action != null)
            TextButton(
              onPressed: onTap,
              style: TextButton.styleFrom(
                foregroundColor: brandRed,
                textStyle: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 13,
                ),
              ),
              child: Text(action!),
            ),
        ],
      );
}

/// Soft pastel card shell with gradient wash + abstract curved blobs.
