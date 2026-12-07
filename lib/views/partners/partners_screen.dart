import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import '../../utils/partner_order_meta.dart';
import '../../viewmodels/sales_state.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import '../../models/partner.dart';
import 'partner_detail_screen.dart';
                                       
// ─── Local design tokens (aligned with Cx system) ────────────────────────

const _chipHPad = 14.0;
const _pagePad = EdgeInsets.fromLTRB(16, 12, 16, 24);

BorderRadius get _brMd => Cx.brMd;
BorderRadius get _brSm => BorderRadius.circular(Cx.radiusSm);

Color _borderColor(BuildContext context) =>
    Theme.of(context).dividerColor.withValues(alpha: .45);

Color _softFill(BuildContext context) => Cx.isDark(context)
    ? const Color(0xFF4A6FA5).withValues(alpha: .16)
    : Cx.blueSoft.withValues(alpha: .55);

InputDecoration _searchDecoration(
  BuildContext context, {
  required String hint,
  Widget? suffix,
}) {
  return Cx.fieldDecoration(context, hint: hint, suffix: suffix).copyWith(
    prefixIcon: Icon(Icons.search_rounded, color: Cx.textMuted(context), size: 22),
  );
}

String _moneyCompact(num? value) {
  if (value == null) return '—';
  final amount = value.toDouble();
  if (amount.isNaN) return '—';
  final abs = amount.abs();
  if (abs >= 1000000) {
    final millions = amount / 1000000;
    final digits = millions.abs() >= 10 ? 0 : 1;
    final text =
        millions.toStringAsFixed(digits).replaceAll(RegExp(r'\.0$'), '');
    return 'PKR ${text}M';
  }
  if (abs >= 1000) {
    final thousands = amount / 1000;
    final digits = thousands.abs() >= 10 ? 0 : 1;
    final text =
        thousands.toStringAsFixed(digits).replaceAll(RegExp(r'\.0$'), '');
    return 'PKR ${text}K';
  }
  return money(amount);
}

InputDecoration _sheetFieldDecoration(BuildContext context, String label) {
  return Cx.fieldDecoration(context, label: label);
}

class PartnersScreen extends StatefulWidget {
  const PartnersScreen({
    super.key,
    required this.store,
    required this.onNewPartner,
  });

  final SalesStore store;
  final VoidCallback onNewPartner;

  @override
  State<PartnersScreen> createState() => _PartnersScreenState();
}

class _PartnersScreenState extends State<PartnersScreen> {
  final _search = TextEditingController();
  Timer? _debounce;
  String _type = 'All';
  String? _city;
  String? _status;
  String? _source;
  bool _refreshing = false;

  static const _types = [
    'All',
    'Retailer',
    'Distributor',
    'Corporate',
    'Installer',
    'End User',
  ];

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  void _onSearchChanged(String _) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), () {
      if (!mounted) return;
      _refreshDirectory();
    });
    setState(() {});
  }

  Future<void> _refreshDirectory() async {
    setState(() => _refreshing = true);
    try {
      await widget.store.refresh_partners(
        search: _search.text.trim(),
        type: _type,
        city: _city,
        source: _mapSourceFilter(_source),
        is_active: _status == 'Active'
            ? true
            : _status == 'Inactive'
                ? false
                : null,
      );
    } finally {
      if (mounted) setState(() => _refreshing = false);
    }
  }

  String? _mapSourceFilter(String? label) {
    if (label == null) return null;
    switch (label) {
      case 'Sales Portal':
        return 'sales_portal';
      case 'ChargeX Website':
        return 'chargex_website';
      case 'S2S API':
        return 's2s';
      default:
        return label.toLowerCase().replaceAll(' ', '_');
    }
  }

  bool get _hasAdvancedFilters =>
      _city != null || _status != null || _source != null;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: BlocBuilder<SalesStore, SalesState>(
          bloc: widget.store,
          builder: (context, _) => _directory(),
        ),
      );

  Widget _directory() {
    final query = _search.text.trim().toLowerCase();
    final partners = widget.store.partners.where((partner) {
      final matchesType = _type == 'All' || partner.type == _type;
      final matchesCity = _city == null || partner.city == _city;
      final matchesStatus = _status == null || partner.status == _status;
      final matchesSource = _source == null || partner.source == _source;
      final matchesQuery = query.isEmpty ||
          '${partner.name} ${partner.id} ${partner.phone} ${partner.email} ${partner.company} ${partner.ntn}'
              .toLowerCase()
              .contains(query);
      return matchesType &&
          matchesCity &&
          matchesStatus &&
          matchesSource &&
          matchesQuery;
    }).toList();

    final summary = widget.store.directory_summary;
    final total = summary.total_partners > 0
        ? summary.total_partners
        : widget.store.partners.length;
    final activeCount = widget.store.partners
        .where((p) => p.status.toLowerCase() == 'active')
        .length;

    return RefreshIndicator(
      color: brandRed,
      onRefresh: _refreshDirectory,
      child: ListView(
        padding: _pagePad,
        children: [
          PageTitle(
            title: 'Partners',
            subtitle: 'Directory and onboarding workflows',
            action: _HeaderActionButton(
              tooltip: 'Onboard partner',
              icon: Icons.person_add_alt_1_rounded,
              onPressed: widget.onNewPartner,
            ),
          ),
          const SizedBox(height: 14),
          const LiveApiNotice(),
          const SizedBox(height: 16),
          _KpiStrip(
            items: [
              _KpiItem(
                label: 'Accounts',
                value: '$total',
                icon: Icons.groups_outlined,
                tone: const Color(0xFF0E7490),
              ),
              _KpiItem(
                label: 'Active',
                value: '$activeCount',
                icon: Icons.verified_outlined,
                tone: const Color(0xFF0F766E),
              ),
              _KpiItem(
                label: 'Invoiced',
                value: _moneyCompact(summary.invoiced_pkr),
                icon: Icons.receipt_long_outlined,
                tone: brandRed,
              ),
            ],
          ),
          const SizedBox(height: 16),
          PartnerSurfaceCard(
            padding: 12,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _search,
                        onChanged: _onSearchChanged,
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
                        decoration: _searchDecoration(
                          context,
                          hint: 'Search name, NTN, phone…',
                          suffix: _refreshing
                              ? const Padding(
                                  padding: EdgeInsets.all(12),
                                  child: SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: brandRed,
                                    ),
                                  ),
                                )
                              : (_search.text.isNotEmpty
                                  ? IconButton(
                                      tooltip: 'Clear',
                                      onPressed: () {
                                        _search.clear();
                                        _onSearchChanged('');
                                      },
                                      icon: Icon(
                                        Icons.close_rounded,
                                        size: 18,
                                        color: Cx.textMuted(context),
                                      ),
                                    )
                                  : null),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    _FilterIconButton(
                      active: _hasAdvancedFilters,
                      onPressed: _showFilters,
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                _ChipScroller(
                  children: [
                    for (final type in _types)
                      _SelectChip(
                        label: type == 'All'
                            ? 'All ($total)'
                            : '$type (${_typeCount(type)})',
                        selected: _type == type,
                        onTap: () async {
                          setState(() => _type = type);
                          await _refreshDirectory();
                        },
                      ),
                  ],
                ),
                if (_hasAdvancedFilters) ...[
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      if (_city != null)
                        _ActiveFilterPill(
                          label: _city!,
                          onClear: () async {
                            setState(() => _city = null);
                            await _refreshDirectory();
                          },
                        ),
                      if (_source != null)
                        _ActiveFilterPill(
                          label: _source!,
                          onClear: () async {
                            setState(() => _source = null);
                            await _refreshDirectory();
                          },
                        ),
                      if (_status != null)
                        _ActiveFilterPill(
                          label: _status!,
                          onClear: () async {
                            setState(() => _status = null);
                            await _refreshDirectory();
                          },
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (partners.isEmpty)
            const _EmptyState(
              icon: Icons.people_outline_rounded,
              title: 'No partners found',
              detail: 'Try adjusting your search or filters.',
            )
          else
            for (var i = 0; i < partners.length; i++)
              _StaggeredItem(
                index: i,
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: _PartnerCard(
                    partner: partners[i],
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => PartnerDetailScreen(
                          store: widget.store,
                          partner: partners[i],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
        ],
      ),
    );
  }

  int _typeCount(String type) {
    final fromSummary = widget.store.directory_summary.by_type;
    final key = type.toUpperCase().replaceAll(' ', '_');
    if (fromSummary.containsKey(key)) return fromSummary[key] ?? 0;
    return widget.store.partners.where((p) => p.type == type).length;
  }

  Future<void> _showFilters() async {
    final cities = {
      ...widget.store.directory_summary.cities,
      ...widget.store.partners.map((p) => p.city),
    }.where((c) => c.trim().isNotEmpty).toList()
      ..sort();
    String? city = _city;
    String? status = _status;
    String? source = _source;

    final result = await showModalBottomSheet<(String?, String?, String?)>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (context) => StatefulBuilder(
        builder: (context, setSheetState) => SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              22,
              4,
              22,
              18 + MediaQuery.viewInsetsOf(context).bottom,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Filter partners',
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Narrow the directory by city, source, or status.',
                  style: TextStyle(color: Cx.textMuted(context), fontSize: 13),
                ),
                const SizedBox(height: 18),
                PartnerSurfaceCard(
                  padding: 12,
                  child: Column(
                    children: [
                      CxSelectField<String?>(
                        label: 'City',
                        value: city,
                        items: [
                          const CxSelectOption(
                            value: null,
                            label: 'All cities',
                            icon: Icons.location_city_outlined,
                          ),
                          ...cities.map(
                            (c) => CxSelectOption(
                              value: c,
                              label: c,
                              icon: Icons.place_outlined,
                            ),
                          ),
                        ],
                        onChanged: (value) => setSheetState(() => city = value),
                      ),
                      const SizedBox(height: 12),
                      CxSelectField<String?>(
                        label: 'Source',
                        value: source,
                        items: const [
                          CxSelectOption(
                            value: null,
                            label: 'All sources',
                            icon: Icons.filter_alt_outlined,
                          ),
                          CxSelectOption(
                            value: 'Sales Portal',
                            label: 'Sales Portal',
                            icon: Icons.desktop_windows_outlined,
                          ),
                          CxSelectOption(
                            value: 'ChargeX Website',
                            label: 'ChargeX Website',
                            icon: Icons.language_rounded,
                          ),
                          CxSelectOption(
                            value: 'S2S API',
                            label: 'S2S API',
                            icon: Icons.api_rounded,
                          ),
                        ],
                        onChanged: (value) =>
                            setSheetState(() => source = value),
                      ),
                      const SizedBox(height: 12),
                      CxSelectField<String?>(
                        label: 'Status',
                        value: status,
                        items: const [
                          CxSelectOption(
                            value: null,
                            label: 'All statuses',
                            icon: Icons.tune_rounded,
                          ),
                          CxSelectOption(
                            value: 'Active',
                            label: 'Active',
                            icon: Icons.check_circle_outline_rounded,
                          ),
                          CxSelectOption(
                            value: 'Inactive',
                            label: 'Inactive',
                            icon: Icons.pause_circle_outline_rounded,
                          ),
                        ],
                        onChanged: (value) =>
                            setSheetState(() => status = value),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => setSheetState(() {
                          city = null;
                          status = null;
                          source = null;
                        }),
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size.fromHeight(48),
                          foregroundColor: ink,
                          side: BorderSide(color: _borderColor(context)),
                          shape: RoundedRectangleBorder(borderRadius: _brMd),
                        ),
                        child: const Text(
                          'Clear',
                          style: TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      flex: 2,
                      child: FilledButton(
                        onPressed: () =>
                            Navigator.pop(context, (city, status, source)),
                        style: FilledButton.styleFrom(
                          minimumSize: const Size.fromHeight(48),
                          backgroundColor: brandRed,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(borderRadius: _brMd),
                        ),
                        child: const Text(
                          'Apply filters',
                          style: TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (result != null && mounted) {
      setState(() {
        _city = result.$1;
        _status = result.$2;
        _source = result.$3;
      });
      await _refreshDirectory();
    }
  }

}

// ─── Shared chrome ───────────────────────────────────────────────────────

class _HeaderActionButton extends StatelessWidget {
  const _HeaderActionButton({
    required this.tooltip,
    required this.icon,
    required this.onPressed,
  });

  final String tooltip;
  final IconData icon;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Tooltip(
        message: tooltip,
        child: Material(
          color: brandRed.withValues(alpha: .10),
          borderRadius: _brMd,
          child: InkWell(
            onTap: onPressed,
            borderRadius: _brMd,
            child: Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                borderRadius: _brMd,
                border: Border.all(color: brandRed.withValues(alpha: .28)),
              ),
              child: Icon(icon, color: brandRed, size: 22),
            ),
          ),
        ),
      );
}

class _FilterIconButton extends StatelessWidget {
  const _FilterIconButton({required this.active, required this.onPressed});

  final bool active;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Tooltip(
        message: 'More filters',
        child: Material(
          color: active
              ? brandRed.withValues(alpha: .12)
              : _softFill(context),
          borderRadius: _brMd,
          child: InkWell(
            onTap: onPressed,
            borderRadius: _brMd,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 48,
              height: 48,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                borderRadius: _brMd,
                border: Border.all(
                  color: active
                      ? brandRed.withValues(alpha: .35)
                      : _borderColor(context),
                ),
              ),
              child: Badge(
                isLabelVisible: active,
                smallSize: 8,
                backgroundColor: brandRed,
                child: Icon(
                  Icons.tune_rounded,
                  color: active ? brandRed : Cx.textMuted(context),
                  size: 22,
                ),
              ),
            ),
          ),
        ),
      );
}

class _KpiStrip extends StatelessWidget {
  const _KpiStrip({required this.items});
  final List<_KpiItem> items;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final tight = constraints.maxWidth < 360;
        return Row(
          children: [
            for (var i = 0; i < items.length; i++) ...[
              if (i > 0) const SizedBox(width: 8),
              Expanded(
                child: PartnerSurfaceCard(
                  padding: tight ? 10 : 12,
                  accent: items[i].tone,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 28,
                            height: 28,
                            decoration: BoxDecoration(
                              color: items[i].tone.withValues(alpha: .12),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Icon(
                              items[i].icon,
                              size: 15,
                              color: items[i].tone,
                            ),
                          ),
                          const Spacer(),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        items[i].value,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: tight ? 14 : 16,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.2,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        items[i].label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ],
        );
      },
    );
  }
}

class _KpiItem {
  const _KpiItem({
    required this.label,
    required this.value,
    required this.icon,
    required this.tone,
  });
  final String label;
  final String value;
  final IconData icon;
  final Color tone;
}

class _ChipScroller extends StatelessWidget {
  const _ChipScroller({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        child: Row(
          children: [
            for (var i = 0; i < children.length; i++) ...[
              if (i > 0) const SizedBox(width: 8),
              children[i],
            ],
          ],
        ),
      );
}

class _SelectChip extends StatelessWidget {
  const _SelectChip({
    required this.label,
    required this.selected,
    required this.onTap,
    this.tone = brandRed,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final Color tone;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(22),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          padding: const EdgeInsets.symmetric(
            horizontal: _chipHPad,
            vertical: 9,
          ),
          decoration: BoxDecoration(
            color: selected
                ? tone.withValues(alpha: .12)
                : Theme.of(context).cardColor,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(
              color: selected
                  ? tone.withValues(alpha: .40)
                  : _borderColor(context),
            ),
            boxShadow: selected
                ? [
                    BoxShadow(
                      color: tone.withValues(alpha: .10),
                      blurRadius: 8,
                      offset: const Offset(0, 2),
                    ),
                  ]
                : null,
          ),
          child: AnimatedDefaultTextStyle(
            duration: const Duration(milliseconds: 200),
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: selected ? tone : Cx.textMuted(context),
            ),
            child: Text(label),
          ),
        ),
      ),
    );
  }
}

class _ActiveFilterPill extends StatelessWidget {
  const _ActiveFilterPill({required this.label, required this.onClear});
  final String label;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.only(left: 10, right: 4, top: 4, bottom: 4),
        decoration: BoxDecoration(
          color: brandRed.withValues(alpha: .08),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: brandRed.withValues(alpha: .22)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: brandRed,
              ),
            ),
            const SizedBox(width: 2),
            InkWell(
              onTap: onClear,
              borderRadius: BorderRadius.circular(12),
              child: const Padding(
                padding: EdgeInsets.all(4),
                child: Icon(Icons.close_rounded, size: 14, color: brandRed),
              ),
            ),
          ],
        ),
      );
}

class _StaggeredItem extends StatelessWidget {
  const _StaggeredItem({required this.index, required this.child});
  final int index;
  final Widget child;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        duration: Duration(milliseconds: 240 + (index * 20).clamp(0, 200)),
        curve: Curves.easeOutCubic,
        builder: (context, value, child) => Opacity(
          opacity: value,
          child: Transform.translate(
            offset: Offset(0, (1 - value) * 14),
            child: child,
          ),
        ),
        child: child,
      );
}

class _PartnerCard extends StatelessWidget {
  const _PartnerCard({required this.partner, required this.onTap});
  final Partner partner;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final typeColor = _typeColor(partner.type);
    return PartnerCardShell(
        accent: typeColor,
        padding: 12,
        onTap: onTap,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: typeColor.withValues(alpha: .12),
                borderRadius: BorderRadius.circular(11),
                border: Border.all(color: typeColor.withValues(alpha: .18)),
              ),
              child: Icon(
                _partnerIcon(partner.type),
                size: 18,
                color: typeColor,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    partner.name,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                      letterSpacing: -0.1,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    [
                      if (partner.city.isNotEmpty) partner.city,
                      if (partner.orders > 0) '${partner.orders} orders',
                    ].join(' · '),
                    style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 5,
                    children: [
                      _TypeChip(partner.type),
                      StatusPill(partner.status),
                      StatusPill(
                        resolve_partner_kyc(partner.raw).approved
                            ? 'KYC approved'
                            : 'KYC not approved',
                      ),
                    ],
                  ),
                  if (partner.phone.isNotEmpty || partner.email.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(
                      [
                        if (partner.phone.isNotEmpty) partner.phone,
                        if (partner.email.isNotEmpty) partner.email,
                      ].join(' · '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(width: 4),
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Icon(
                Icons.chevron_right_rounded,
                color: Cx.textMuted(context).withValues(alpha: .8),
              ),
            ),
          ],
        ),
    );
  }
}

class _TypeChip extends StatelessWidget {
  const _TypeChip(this.type);
  final String type;

  @override
  Widget build(BuildContext context) {
    final color = _typeColor(type);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .10),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: .22)),
      ),
      child: Text(
        type,
        style: TextStyle(
          fontSize: 10,
          fontWeight: FontWeight.w700,
          color: color,
        ),
      ),
    );
  }
}

Color _typeColor(String type) => switch (type) {
      'Retailer' => const Color(0xFF0E7490),
      'Distributor' => const Color(0xFFC2410C),
      'Corporate' => const Color(0xFF4338CA),
      'Installer' => const Color(0xFFB45309),
      'End User' => const Color(0xFF7C3AED),
      _ => mutedInk,
    };

IconData _partnerIcon(String type) => switch (type) {
      'Retailer' => Icons.storefront_outlined,
      'Distributor' => Icons.local_shipping_outlined,
      'Corporate' => Icons.apartment_rounded,
      'Installer' => Icons.handyman_outlined,
      _ => Icons.person_outline_rounded,
    };

class _EmptyState extends StatelessWidget {
  const _EmptyState({
    required this.icon,
    required this.title,
    required this.detail,
  });
  final IconData icon;
  final String title;
  final String detail;

  @override
  Widget build(BuildContext context) => PartnerSurfaceCard(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
          child: SizedBox(
            width: double.infinity,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: brandRed.withValues(alpha: .08),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(
                    icon,
                    size: 22,
                    color: brandRed.withValues(alpha: .75),
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  title,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  detail,
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: Cx.textMuted(context),
                    fontSize: 12,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
}
