import 'package:material_ui/material_ui.dart';

import 'app_state.dart';
import 'common.dart';
import 'onboarding_screen.dart';

class PartnersScreen extends StatefulWidget {
  const PartnersScreen({
    super.key,
    required this.store,
    required this.onNewPartner,
    this.initialSegment = 0,
  });

  final SalesStore store;
  final VoidCallback onNewPartner;
  final int initialSegment;

  @override
  State<PartnersScreen> createState() => _PartnersScreenState();
}

class _PartnersScreenState extends State<PartnersScreen> {
  final _search = TextEditingController();
  late int _segment;
  String _type = 'All';
  String _kycState = 'All';
  String? _city;
  String? _status;
  String? _source;

  @override
  void initState() {
    super.initState();
    _segment = widget.initialSegment;
  }

  @override
  void didUpdateWidget(covariant PartnersScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialSegment != widget.initialSegment) {
      _segment = widget.initialSegment;
    }
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SafeArea(
    child: AnimatedBuilder(
      animation: widget.store,
      builder: (context, _) => _segment == 0 ? _directory() : _kyc(),
    ),
  );

  Widget _directory() {
    final query = _search.text.trim().toLowerCase();
    final partners = widget.store.partners.where((partner) {
      final matchesType = _type == 'All' || partner.type == _type;
      final matchesCity = _city == null || partner.city == _city;
      final matchesStatus = _status == null || partner.status == _status;
      final matchesSource = _source == null || partner.source == _source;
      final matchesQuery =
          query.isEmpty ||
          '${partner.name} ${partner.id} ${partner.phone} ${partner.email} ${partner.company} ${partner.ntn}'
              .toLowerCase()
              .contains(query);
      return matchesType &&
          matchesCity &&
          matchesStatus &&
          matchesSource &&
          matchesQuery;
    }).toList();
    final pendingKyc = widget.store.partners.where(
      (partner) =>
          partner.kycState == 'Application' ||
          partner.kycState == 'Under Review',
    ).length;

    return RefreshIndicator(
      color: brandRed,
      onRefresh: () => widget.store.refresh_partners(
        search: _search.text.trim(),
        type: _type,
      ),
      child: ListView(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 26),
      children: [
        PageTitle(
          title: 'Partners',
          subtitle: 'Directory and verification tasks',
          action: IconButton(
            tooltip: 'Onboard partner',
            onPressed: widget.onNewPartner,
            icon: const Icon(Icons.person_add_alt_1_rounded, color: brandRed),
          ),
        ),
        const SizedBox(height: 17),
        const LiveApiNotice(),
        const SizedBox(height: 18),
        SegmentedButton<int>(
          segments: const [
            ButtonSegment(value: 0, label: Text('Directory')),
            ButtonSegment(value: 1, label: Text('KYC')),
          ],
          selected: {_segment},
          onSelectionChanged: (value) => setState(() => _segment = value.first),
          showSelectedIcon: false,
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: _SummaryTile(
                label: 'Total partners',
                value:
                    '${widget.store.directory_summary.total_partners > 0 ? widget.store.directory_summary.total_partners : widget.store.partners.length}',
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _SummaryTile(
                label: 'Pending KYC',
                value:
                    '${widget.store.directory_summary.pending_kyc > 0 ? widget.store.directory_summary.pending_kyc : pendingKyc}',
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _search,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  hintText: 'Search name, NTN, phone…',
                  prefixIcon: const Icon(Icons.search_rounded),
                  filled: true,
                  fillColor: Theme.of(context).cardColor,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: BorderSide(color: Theme.of(context).dividerColor),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: BorderSide(color: Theme.of(context).dividerColor),
                  ),
                  contentPadding: const EdgeInsets.symmetric(vertical: 12),
                ),
              ),
            ),
            const SizedBox(width: 8),
            IconButton.filledTonal(
              tooltip: 'More filters',
              onPressed: _showFilters,
              icon: const Icon(Icons.tune_rounded),
            ),
          ],
        ),
        const SizedBox(height: 12),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final type in const [
                'All',
                'Retailer',
                'End User',
                'Corporate',
                'Installer',
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 7),
                  child: ChoiceChip(
                    label: Text(
                      type == 'All'
                          ? 'All (${widget.store.partners.length})'
                          : '$type (${widget.store.partners.where((p) => p.type == type).length})',
                    ),
                    selected: _type == type,
                    onSelected: (_) => setState(() => _type = type),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (partners.isEmpty)
          _EmptyState(
            icon: Icons.people_outline_rounded,
            title: 'No partners found',
            detail: 'Try adjusting your search or filters.',
          )
        else
          for (final partner in partners)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: _PartnerCard(
                partner: partner,
                kycView: true,
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => PartnerDetailScreen(partner: partner),
                  ),
                ),
              ),
            ),
      ],
      ),
    );
  }

  Widget _kyc() {
    final from_api = widget.store.kyc_applications;
    final from_partners = widget.store.partners.where(
      (partner) =>
          partner.kycState != 'Not started' && partner.kycState.isNotEmpty,
    );
    final partner_rows = from_api.isNotEmpty
        ? from_api
              .where((app) => _kycState == 'All' || app.state == _kycState)
              .map(
                (app) => Partner(
                  id: app.id,
                  name: app.partner_name,
                  type: app.type.isEmpty ? 'Retailer' : app.type,
                  phone: '',
                  email: app.email,
                  city: '',
                  status: 'Onboarding',
                  kycState: app.state,
                ),
              )
              .toList()
        : from_partners
              .where((p) => _kycState == 'All' || p.kycState == _kycState)
              .toList();
    return RefreshIndicator(
      color: brandRed,
      onRefresh: () => widget.store.refresh_kyc(state: _kycState),
      child: ListView(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 26),
      children: [
        const PageTitle(
          title: 'KYC & verifications',
          subtitle: 'Review partner application progress',
        ),
        const SizedBox(height: 17),
        const LiveApiNotice(),
        const SizedBox(height: 18),
        SegmentedButton<int>(
          segments: const [
            ButtonSegment(value: 0, label: Text('Directory')),
            ButtonSegment(value: 1, label: Text('KYC')),
          ],
          selected: {_segment},
          onSelectionChanged: (value) => setState(() => _segment = value.first),
          showSelectedIcon: false,
        ),
        const SizedBox(height: 14),
        PrimaryButton(
          label: 'Start KYC for retailer',
          icon: Icons.fact_check_outlined,
          onPressed: _startKyc,
        ),
        const SizedBox(height: 16),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final state in const [
                'All',
                'Application',
                'Under Review',
                'Approved',
                'Rejected',
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 7),
                  child: ChoiceChip(
                    label: Text(state),
                    selected: _kycState == state,
                    onSelected: (_) async {
                      setState(() => _kycState = state);
                      await widget.store.refresh_kyc(state: state);
                    },
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 11),
        for (final partner in partner_rows)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: _PartnerCard(
              partner: partner,
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => KycFormScreen(
                    store: widget.store,
                    partner: partner,
                  ),
                ),
              ),
              trailing: const Icon(Icons.chevron_right_rounded),
            ),
          ),
        if (partner_rows.isEmpty)
          _EmptyState(
            icon: Icons.verified_user_outlined,
            title: 'No KYC applications',
            detail: 'Applications matching this state will show here.',
          ),
      ],
      ),
    );
  }

  Future<void> _showFilters() async {
    final cities = widget.store.partners.map((p) => p.city).toSet().toList();
    final statuses = widget.store.partners.map((p) => p.status).toSet().toList();
    final result = await showModalBottomSheet<(String?, String?, String?)>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (context) => StatefulBuilder(
        builder: (context, setSheetState) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(22, 8, 22, 26),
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
                const SizedBox(height: 18),
                DropdownButtonFormField<String?>(
                  initialValue: _city,
                  decoration: const InputDecoration(labelText: 'City'),
                  items: [
                    const DropdownMenuItem(value: null, child: Text('All cities')),
                    ...cities.map((city) => DropdownMenuItem(value: city, child: Text(city))),
                  ],
                  onChanged: (value) => setSheetState(() => _city = value),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String?>(
                  initialValue: _source,
                  decoration: const InputDecoration(labelText: 'Source'),
                  items: const [
                    DropdownMenuItem(value: null, child: Text('All sources')),
                    DropdownMenuItem(
                      value: 'Sales Portal',
                      child: Text('Sales Portal'),
                    ),
                    DropdownMenuItem(
                      value: 'Partner Portal',
                      child: Text('Partner Portal'),
                    ),
                  ],
                  onChanged: (value) => setSheetState(() => _source = value),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String?>(
                  initialValue: _status,
                  decoration: const InputDecoration(labelText: 'Status'),
                  items: [
                    const DropdownMenuItem(value: null, child: Text('All statuses')),
                    ...statuses.map((status) => DropdownMenuItem(value: status, child: Text(status))),
                  ],
                  onChanged: (value) => setSheetState(() => _status = value),
                ),
                const SizedBox(height: 20),
                Row(
                  children: [
                    TextButton(
                      onPressed: () {
                        setSheetState(() {
                          _city = null;
                          _status = null;
                          _source = null;
                        });
                      },
                      child: const Text('Clear'),
                    ),
                    const Spacer(),
                    FilledButton(
                      onPressed: () =>
                          Navigator.pop(context, (_city, _status, _source)),
                      child: const Text('Apply filters'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (result != null && mounted) setState(() {});
  }

  Future<void> _startKyc() async {
    final retailers = widget.store.partners
        .where((partner) => partner.type == 'Retailer')
        .toList();
    final partner = await showModalBottomSheet<Partner>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (context) => _RetailerPicker(retailers: retailers),
    );
    if (partner == null || !mounted) return;
    try {
      await widget.store.start_kyc_for_retailer(partner);
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$error')),
      );
    }
    if (!mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => KycFormScreen(store: widget.store, partner: partner),
      ),
    );
  }
}

class _RetailerPicker extends StatefulWidget {
  const _RetailerPicker({required this.retailers});
  final List<Partner> retailers;

  @override
  State<_RetailerPicker> createState() => _RetailerPickerState();
}

class _RetailerPickerState extends State<_RetailerPicker> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final filtered = widget.retailers
        .where((p) => '${p.name} ${p.city}'.toLowerCase().contains(_query.toLowerCase()))
        .toList();
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
        child: SizedBox(
          height: MediaQuery.sizeOf(context).height * .65,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Select a retailer',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 6),
              const Text('Creates a KYC application for an onboarded retailer.', style: TextStyle(color: mutedInk)),
              const SizedBox(height: 14),
              TextField(
                onChanged: (value) => setState(() => _query = value),
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search_rounded),
                  hintText: 'Search retailers',
                ),
              ),
              const SizedBox(height: 10),
              Expanded(
                child: ListView(
                  children: [
                    for (final partner in filtered)
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(partner.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text('${partner.id} · ${partner.city}'),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => Navigator.pop(context, partner),
                      ),
                    if (filtered.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(18),
                        child: Text('No retailers found.', style: TextStyle(color: mutedInk)),
                      ),
                  ],
                ),
              ),
              OutlinedButton(
                onPressed: () => Navigator.pop(context),
                style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                child: const Text('Cancel'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SummaryTile extends StatelessWidget {
  const _SummaryTile({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    padding: 14,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
        const SizedBox(height: 3),
        Text(label, style: const TextStyle(color: mutedInk, fontSize: 11)),
      ],
    ),
  );
}

class _PartnerCard extends StatelessWidget {
  const _PartnerCard({
    required this.partner,
    required this.onTap,
    this.trailing,
    this.kycView = false,
  });
  final Partner partner;
  final VoidCallback onTap;
  final Widget? trailing;
  final bool kycView;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    padding: 15,
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Row(
        children: [
          CircleAvatar(
            backgroundColor: brandRed.withValues(alpha: .1),
            foregroundColor: brandRed,
            child: Icon(_partnerIcon(partner.type), size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(partner.name, style: const TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 3),
                Text(
                  '${partner.id} · ${partner.city}',
                  style: const TextStyle(color: mutedInk, fontSize: 11),
                ),
                const SizedBox(height: 7),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    _TypeChip(partner.type),
                    StatusPill(kycView ? partner.kycState : partner.status),
                  ],
                ),
                const SizedBox(height: 5),
                Text(
                  '${partner.phone} · ${partner.email}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: mutedInk, fontSize: 10),
                ),
                if (kycView)
                  Text(
                    'Last updated · ${shortDate(DateTime.now())}',
                    style: const TextStyle(color: mutedInk, fontSize: 10),
                  ),
              ],
            ),
          ),
          trailing ?? const Icon(Icons.chevron_right_rounded, color: mutedInk),
        ],
      ),
    ),
  );
}

class _TypeChip extends StatelessWidget {
  const _TypeChip(this.type);
  final String type;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
    decoration: BoxDecoration(
      color: const Color(0xFFEFF1F4),
      borderRadius: BorderRadius.circular(16),
    ),
    child: Text(type, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600)),
  );
}

IconData _partnerIcon(String type) => switch (type) {
  'Retailer' => Icons.storefront_outlined,
  'Corporate' => Icons.apartment_rounded,
  'Installer' => Icons.handyman_outlined,
  _ => Icons.person_outline_rounded,
};

class PartnerDetailScreen extends StatelessWidget {
  const PartnerDetailScreen({super.key, required this.partner});
  final Partner partner;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Partner details')),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const DemoNotice(),
        const SizedBox(height: 18),
        SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  CircleAvatar(
                    radius: 25,
                    backgroundColor: brandRed.withValues(alpha: .1),
                    foregroundColor: brandRed,
                    child: Icon(_partnerIcon(partner.type)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(partner.name, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
                  ),
                ],
              ),
              const SizedBox(height: 13),
              Wrap(spacing: 7, children: [_TypeChip(partner.type), StatusPill(partner.status)]),
              const Divider(height: 26),
              _InfoLine(label: 'Partner ID', value: partner.id, mono: true),
              _InfoLine(label: 'Contact', value: partner.name),
              _InfoLine(label: 'Phone', value: partner.phone),
              _InfoLine(label: 'Email', value: partner.email),
              _InfoLine(label: 'City', value: partner.city),
              _InfoLine(label: 'Source', value: partner.source),
              _InfoLine(label: 'Address', value: partner.address.isEmpty ? 'Not provided' : partner.address),
              _InfoLine(label: 'Company', value: partner.company.isEmpty ? 'Not provided' : partner.company),
              _InfoLine(label: 'NTN', value: _mask(partner.ntn)),
              _InfoLine(label: 'KYC state', value: partner.kycState),
              _InfoLine(label: 'Orders', value: '${partner.orders}'),
              if (partner.latitude != null && partner.longitude != null)
                _InfoLine(
                  label: 'GPS',
                  value: '${partner.latitude!.toStringAsFixed(5)}, ${partner.longitude!.toStringAsFixed(5)}',
                ),
            ],
          ),
        ),
      ],
    ),
  );
}

String _mask(String value) {
  if (value.length < 6) return value.isEmpty ? 'Not provided' : value;
  return '${value.substring(0, 3)}-********-${value.substring(value.length - 1)}';
}

class _InfoLine extends StatelessWidget {
  const _InfoLine({required this.label, required this.value, this.mono = false});
  final String label;
  final String value;
  final bool mono;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 8),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 95,
          child: Text(label, style: const TextStyle(color: mutedInk, fontSize: 12)),
        ),
        Expanded(
          child: Text(
            value,
            style: TextStyle(
              fontWeight: FontWeight.w600,
              fontSize: 12,
              fontFamily: mono ? 'monospace' : null,
            ),
          ),
        ),
      ],
    ),
  );
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({required this.icon, required this.title, required this.detail});
  final IconData icon;
  final String title;
  final String detail;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    child: Column(
      children: [
        Icon(icon, size: 34, color: mutedInk),
        const SizedBox(height: 10),
        Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
        const SizedBox(height: 4),
        Text(detail, textAlign: TextAlign.center, style: const TextStyle(color: mutedInk, fontSize: 12)),
      ],
    ),
  );
}
