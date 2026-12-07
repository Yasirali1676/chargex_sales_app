import 'package:material_ui/material_ui.dart';

import '../../constants/order_workflow.dart';
import '../../routing/app_router.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({
    super.key,
    required this.store,
    required this.darkMode,
    required this.onThemeChanged,
    required this.onLogout,
    this.onBack,
    this.onOpenDeliveries,
  });
     
  final SalesStore store;
  final bool darkMode;
  final ValueChanged<bool> onThemeChanged;
  final VoidCallback onLogout;
  final VoidCallback? onBack;
  final VoidCallback? onOpenDeliveries;
                   
  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);

    return SafeArea(
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
        children: [
          Row(
            children: [
              Material(
                color: dark ? darkPanelElevated : const Color(0xFFF3F5F8),
                shape: const CircleBorder(),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: onBack ??
                      () {
                        if (Navigator.of(context).canPop()) {
                          Navigator.of(context).pop();
                        }
                      },
                  child: SizedBox(
                    width: 38,
                    height: 38,
                    child: Icon(
                      Icons.arrow_back_rounded,
                      size: 20,
                      color: Cx.text(context),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Text(
                'More',
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 22,
                  letterSpacing: -0.3,
                  color: Cx.text(context),
                ),
              ),
            ],
          ),
          const SizedBox(height: 28),
          const _MoreBrandMark(),
          const SizedBox(height: 28),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: _MoreActionCard(
                  title: 'Lead\nManagement',
                  icon: Icons.trending_up_rounded,
                  color: Cx.green,
                  soft: Cx.greenSoft,
                  height: 132,
                  onTap: () => AppRouter.open_leads(context, store),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _MoreActionCard(
                  title: 'Deliveries',
                  icon: Icons.local_shipping_outlined,
                  color: Cx.orange,
                  soft: Cx.orangeSoft,
                  height: 132,
                  onTap: onOpenDeliveries ?? () {},
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          _MoreActionCard(
            title: 'Settings',
            icon: Icons.settings_outlined,
            color: Cx.purple,
            soft: Cx.purpleSoft,
            height: 118,
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => _LegacySettingsScreen(
                  store: store,
                  onThemeChanged: onThemeChanged,
                  onLogout: onLogout,
                ),
              ),
            ),
          ),
          const SizedBox(height: 28),
          SizedBox(
            height: 52,
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: onLogout,
              icon: const Icon(Icons.logout_rounded, size: 20),
              label: const Text(
                'Logout',
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
              ),
              style: OutlinedButton.styleFrom(
                foregroundColor: brandRed,
                backgroundColor: dark
                    ? brandRed.withValues(alpha: .12)
                    : brandRed.withValues(alpha: .06),
                side: BorderSide(
                  color: brandRed.withValues(alpha: dark ? .55 : .35),
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MoreBrandMark extends StatelessWidget {
  const _MoreBrandMark();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Image.asset(
          BrandAssets.icon_light,
          height: 54,
          fit: BoxFit.contain,
          filterQuality: FilterQuality.high,
          errorBuilder: (context, error, stackTrace) => Text.rich(
            TextSpan(
              style: TextStyle(
                fontSize: 34,
                fontWeight: FontWeight.w800,
                letterSpacing: -0.8,
                color: Cx.text(context),
              ),
              children: const [
                TextSpan(text: 'Charge'),
                TextSpan(text: 'X', style: TextStyle(color: brandRed)),
              ],
            ),
            textAlign: TextAlign.center,
          ),
        ),
        const SizedBox(height: 10),
        Text(
          'SALES PORTAL',
          style: TextStyle(
            fontWeight: FontWeight.w700,
            fontSize: 11,
            letterSpacing: 2.4,
            color: Cx.textMuted(context),
          ),
        ),
      ],
    );
  }
}

class _MoreActionCard extends StatelessWidget {
  const _MoreActionCard({
    required this.title,
    required this.icon,
    required this.color,
    required this.soft,
    required this.onTap,
    this.height = 120,
  });

  final String title;
  final IconData icon;
  final Color color;
  final Color soft;
  final VoidCallback onTap;
  final double height;

  @override
  Widget build(BuildContext context) {
    return PastelCardShell(
      accent: color,
      soft: soft,
      padding: 14,
      height: height,
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AccentIconBox(icon: icon, color: color, soft: soft, size: 36),
          const Spacer(),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: Text(
                  title,
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                    height: 1.15,
                    color: Cx.text(context),
                  ),
                ),
              ),
              SoftArrowButton(color: brandRed, onTap: onTap, size: 28),
            ],
          ),
        ],
      ),
    );
  }
}

/// Previous Profile / Settings layout — opened from the More → Settings card.
class _LegacySettingsScreen extends StatelessWidget {
  const _LegacySettingsScreen({
    required this.store,
    required this.onThemeChanged,
    required this.onLogout,
  });

  final SalesStore store;
  final ValueChanged<bool> onThemeChanged;
  final VoidCallback onLogout;

  static const _profileIndigo = Color(0xFF5B6C9A);

  @override
  Widget build(BuildContext context) {
    final user = store.user;
    final userName = user?.name ?? 'Sales';
    final dark = Cx.isDark(context);
    final divider = dark ? darkEdge : const Color(0xFFE8EAF0);
    final indigo = dark
        ? Color.lerp(_profileIndigo, Colors.white, .18)!
        : _profileIndigo;

    return Scaffold(
      backgroundColor: Cx.page(context),
      body: SoftPageBackground(
        child: SafeArea(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
            children: [
              Row(
                children: [
                  Material(
                    color: dark ? darkPanelElevated : const Color(0xFFF3F5F8),
                    shape: const CircleBorder(),
                    child: InkWell(
                      customBorder: const CircleBorder(),
                      onTap: () => Navigator.of(context).pop(),
                      child: SizedBox(
                        width: 38,
                        height: 38,
                        child: Icon(
                          Icons.arrow_back_rounded,
                          size: 20,
                          color: Cx.text(context),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  const Expanded(
                    child: PageTitle(
                      title: 'Profile',
                      subtitle: 'Your account and preferences',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              ProfileSurfaceCard(
                padding: 16,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        OneIdAvatar(
                          oneId: user?.oneid ?? '',
                          authToken: store.auth.token,
                          name: userName,
                          size: 56,
                          fontSize: 22,
                          showOnlineDot: true,
                          onlineDotBorderColor:
                              dark ? darkPanelElevated : Colors.white,
                          gradient: LinearGradient(
                            colors: [
                              indigo,
                              Color.lerp(indigo, brandRed, .35)!,
                            ],
                          ),
                          boxShadow: [
                            BoxShadow(
                              color:
                                  indigo.withValues(alpha: dark ? .4 : .28),
                              blurRadius: 12,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                userName,
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 17,
                                  color: Cx.text(context),
                                  letterSpacing: -0.2,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: indigo.withValues(
                                    alpha: dark ? .22 : .10,
                                  ),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  user?.role ?? 'Sales',
                                  style: TextStyle(
                                    color: indigo,
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              if ((user?.email ?? '').isNotEmpty) ...[
                                const SizedBox(height: 6),
                                Text(
                                  user!.email,
                                  style: TextStyle(
                                    color: Cx.textMuted(context),
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Divider(height: 1, color: divider),
                    const SizedBox(height: 12),
                    const ChargeXBrandRow(
                      logo_size: 34,
                      title: 'ChargeX Sales',
                      subtitle: 'Field sales companion',
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              const SectionHeading('Settings'),
              const SizedBox(height: 10),
              ProfileSurfaceCard(
                padding: 6,
                child: Column(
                  children: [
                    SwitchListTile.adaptive(
                      contentPadding: const EdgeInsets.fromLTRB(10, 2, 8, 2),
                      secondary: AccentIconBox(
                        icon: Icons.dark_mode_outlined,
                        color: indigo,
                        soft: indigo.withValues(alpha: dark ? .22 : .12),
                        size: 34,
                      ),
                      title: Text(
                        'Dark mode',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          color: Cx.text(context),
                        ),
                      ),
                      value: Theme.of(context).brightness == Brightness.dark,
                      activeThumbColor: brandRed,
                      onChanged: onThemeChanged,
                    ),
                    Divider(height: 1, indent: 56, color: divider),
                    const _ProfileInfoTile(
                      icon: Icons.info_outline_rounded,
                      label: 'App version',
                      value: '1.0.0',
                    ),
                    Divider(height: 1, indent: 56, color: divider),
                    _ProfileInfoTile(
                      icon: Icons.badge_outlined,
                      label: 'OneID',
                      value: user?.oneid ?? '—',
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              const SectionHeading('Order status meanings'),
              const SizedBox(height: 10),
              ProfileSurfaceCard(
                padding: 14,
                child: Column(
                  children: [
                    for (var i = 0; i < order_list_stat_states.length; i++) ...[
                      if (i > 0) ...[
                        const SizedBox(height: 10),
                        Divider(height: 1, color: divider),
                        const SizedBox(height: 10),
                      ],
                      _OrderStatusMeaningRow(
                        state: order_list_stat_states[i],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 20),
              SizedBox(
                height: 48,
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: () {
                    Navigator.of(context).pop();
                    onLogout();
                  },
                  icon: const Icon(Icons.logout_rounded, size: 18),
                  label: const Text(
                    'Sign out',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: brandRed,
                    side: BorderSide(
                      color: brandRed.withValues(alpha: dark ? .7 : .55),
                    ),
                    shape: RoundedRectangleBorder(borderRadius: Cx.brMd),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _OrderStatusMeaningRow extends StatelessWidget {
  const _OrderStatusMeaningRow({required this.state});

  final String state;

  @override
  Widget build(BuildContext context) {
    final accent = order_state_accent(state);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 10,
          height: 10,
          margin: const EdgeInsets.only(top: 4),
          decoration: BoxDecoration(color: accent, shape: BoxShape.circle),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                order_state_label(state),
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 13,
                  color: Cx.text(context),
                ),
              ),
              const SizedBox(height: 2),
              Text(
                order_state_description(state),
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 12,
                  height: 1.35,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ProfileNavTile extends StatelessWidget {
  const _ProfileNavTile({
    required this.icon,
    required this.label,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final String subtitle;
  final VoidCallback onTap;

  static const _profileIndigo = Color(0xFF5B6C9A);

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final indigo = dark
        ? Color.lerp(_profileIndigo, Colors.white, .18)!
        : _profileIndigo;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(10, 10, 12, 10),
        child: Row(
          children: [
            AccentIconBox(
              icon: icon,
              color: indigo,
              soft: indigo.withValues(alpha: dark ? .22 : .12),
              size: 34,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      color: Cx.text(context),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 11,
                    ),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.chevron_right_rounded,
              color: Cx.textMuted(context),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProfileInfoTile extends StatelessWidget {
  const _ProfileInfoTile({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  static const _profileIndigo = Color(0xFF5B6C9A);

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final indigo = dark
        ? Color.lerp(_profileIndigo, Colors.white, .18)!
        : _profileIndigo;
    return Padding(
      padding: const EdgeInsets.fromLTRB(10, 10, 12, 10),
      child: Row(
        children: [
          AccentIconBox(
            icon: icon,
            color: indigo,
            soft: indigo.withValues(alpha: dark ? .22 : .12),
            size: 34,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                fontWeight: FontWeight.w700,
                color: Cx.text(context),
              ),
            ),
          ),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.end,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: Cx.textMuted(context),
                fontWeight: FontWeight.w600,
                fontSize: 13,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
