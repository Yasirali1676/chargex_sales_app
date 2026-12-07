import 'dart:convert';

import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';

import '../../constants/battery_po_catalog.dart';
import '../../utils/partner_order_meta.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../models/partner.dart';
import '../../models/sales_order.dart';
import '../../widgets/widgets.dart';
import '../../models/api_response.dart';
import '../orders/create_order_screen.dart';
import '../orders/order_detail_screen.dart';

/// Full partner profile — mirrors web PartnerDetailPage tabs.
class PartnerDetailScreen extends StatefulWidget {
  const PartnerDetailScreen({
    super.key,
    required this.store,
    required this.partner,
  });

  final SalesStore store;
  final Partner partner;

  @override
  State<PartnerDetailScreen> createState() => _PartnerDetailScreenState();
}

class _PartnerDetailScreenState extends State<PartnerDetailScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabs;
  late Partner _partner;
  Map<String, dynamic> _balance = {};
  Map<String, dynamic> _credit = {};
  List<SalesOrder> _orders = [];
  List<Map<String, dynamic>> _invoices = [];
  bool _loading = true;
  String? _error;
  int _overviewSection = 0; // 0 = OneID, 1 = Business
  int _invoiceSubview = 0; // 0 = invoices, 1 = ledger
  List<Map<String, dynamic>> _ledger = [];
  bool _ledgerLoading = false;
  bool _ledgerLoaded = false;
  List<Map<String, dynamic>> _catalogAvailable = [];
  bool _productsCatalogLoading = false;
  bool _productsCatalogLoaded = false;

  @override
  void initState() {
    super.initState();
    _partner = widget.partner;
    _tabs = TabController(length: 5, vsync: this);
    _tabs.addListener(_on_tab_changed);
    _load();
  }

  void _on_tab_changed() {
    if (_tabs.indexIsChanging) return;
    if (_tabs.index == 4 && !_productsCatalogLoaded) {
      _load_products_catalog();
    }
    if (_tabs.index == 3 && _invoiceSubview == 1 && !_ledgerLoaded) {
      _load_ledger();
    }
  }

  @override
  void dispose() {
    _tabs.removeListener(_on_tab_changed);
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final partner = await widget.store.fetch_partner_detail(widget.partner.id);
      Map<String, dynamic> balance = {};
      Map<String, dynamic> credit = {};
      List<SalesOrder> orders = [];
      List<Map<String, dynamic>> invoices = [];
      try {
        balance = await widget.store.api.fetch_partner_balance(partner.id);
      } catch (_) {}
      try {
        credit = await widget.store.api.fetch_credit_summary(partner.id);
      } catch (_) {}
      try {
        final result = await widget.store.api.fetch_orders(
          partner_id: partner.id,
          page_size: 50,
        );
        orders = result.items.map(SalesOrder.from_api).toList();
      } catch (_) {}
      try {
        final result = await widget.store.api.fetch_partner_invoices(
          partner_id: partner.id,
        );
        invoices = result.items;
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        _partner = partner;
        _balance = balance;
        _credit = credit;
        _orders = orders;
        _invoices = invoices;
        _loading = false;
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.message;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = '$error';
        _loading = false;
      });
    }
  }

  num? _num(dynamic value) {
    if (value is num) return value;
    return num.tryParse('$value');
  }

  String _pkr(dynamic value, {bool compact = false}) {
    final amount = _num(value);
    if (amount == null) return '—';
    final n = amount.toDouble();
    if (!compact) return money(n);
    // Inline compact formatting so partner detail does not depend on a
    // top-level helper that some rebuilds fail to resolve via the barrel.
    final abs = n.abs();
    if (abs >= 1000000) {
      final millions = n / 1000000;
      final digits = millions.abs() >= 10 ? 0 : 1;
      final text =
          millions.toStringAsFixed(digits).replaceAll(RegExp(r'\.0$'), '');
      return 'PKR ${text}M';
    }
    if (abs >= 1000) {
      final thousands = n / 1000;
      final digits = thousands.abs() >= 10 ? 0 : 1;
      final text =
          thousands.toStringAsFixed(digits).replaceAll(RegExp(r'\.0$'), '');
      return 'PKR ${text}K';
    }
    return money(n);
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      body: NestedScrollView(
        headerSliverBuilder: (context, inner) => [
          SliverAppBar(
            pinned: true,
            expandedHeight: 178,
            toolbarHeight: CxAppBar.toolbarHeight,
            backgroundColor: Cx.isDark(context) ? darkPage : Colors.white,
            surfaceTintColor: Colors.transparent,
            elevation: 0,
            scrolledUnderElevation: 0,
            iconTheme: IconThemeData(
              color: Cx.textMuted(context),
              size: 22,
            ),
            actionsIconTheme: IconThemeData(
              color: Cx.text(context),
              size: 22,
            ),
            title: Text(
              _partner.name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: Cx.text(context),
                fontWeight: FontWeight.w800,
                fontSize: 17,
                letterSpacing: -0.25,
              ),
            ),
            leading: Padding(
              padding: const EdgeInsets.only(left: 8),
              child: Center(
                child: CxAppBarAction(
                  icon: Icons.arrow_back_ios_new_rounded,
                  tooltip: 'Back',
                  onPressed: () => Navigator.of(context).maybePop(),
                ),
              ),
            ),
            actions: [
              if (_partner.phone.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: Center(
                    child: CxAppBarAction(
                      tooltip: _partner.phone_verified
                          ? 'Phone verified'
                          : 'Verify phone',
                      onPressed:
                          _partner.phone_verified ? null : _verifyPhone,
                      icon: _partner.phone_verified
                          ? Icons.verified_rounded
                          : Icons.phonelink_lock_rounded,
                      iconColor: _partner.phone_verified
                          ? Cx.green
                          : brandRed,
                    ),
                  ),
                ),
              Padding(
                padding: const EdgeInsets.only(right: 8),
                child: Center(
                  child: CxAppBarAction(
                    tooltip: 'Credit',
                    onPressed: _showCredit,
                    icon: Icons.account_balance_wallet_rounded,
                    iconColor: resolve_partner_credit({
                          ..._partner.raw,
                          ..._credit,
                        }).approved
                        ? Cx.green
                        : brandRed,
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(right: 12),
                child: Center(
                  child: CxOverflowMenu(
                    onSelected: (value) async {
                      if (value == 'edit') await _editProfile();
                      if (value == 'refresh') await _load();
                      if (value == 'toggle_active') {
                        await _confirmToggleActive();
                      }
                    },
                    items: [
                      const CxMenuItem(
                        value: 'edit',
                        label: 'Edit profile',
                        icon: Icons.edit_outlined,
                      ),
                      const CxMenuItem(
                        value: 'refresh',
                        label: 'Refresh',
                        icon: Icons.refresh_rounded,
                      ),
                      CxMenuItem(
                        value: 'toggle_active',
                        label: _partner.status.toLowerCase() == 'active'
                            ? 'Deactivate partner'
                            : 'Activate partner',
                        icon: _partner.status.toLowerCase() == 'active'
                            ? Icons.pause_circle_outline_rounded
                            : Icons.play_circle_outline_rounded,
                        destructive:
                            _partner.status.toLowerCase() == 'active',
                      ),
                    ],
                  ),
                ),
              ),
            ],
            flexibleSpace: FlexibleSpaceBar(
              background: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Cx.isDark(context) ? darkPage : Colors.white,
                      scheme.surface,
                      Color.lerp(
                            Cx.isDark(context) ? darkPanel : Colors.white,
                            brandRed,
                            Cx.isDark(context) ? .08 : .035,
                          ) ??
                          scheme.surface,
                    ],
                  ),
                ),
                // Reserve TabBar height so chips never paint over tabs.
                padding: EdgeInsets.fromLTRB(
                  20,
                  MediaQuery.paddingOf(context).top + 52,
                  20,
                  54,
                ),
                alignment: Alignment.bottomLeft,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    _Avatar(partner: _partner, radius: 26),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _partner.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 18,
                              color: Cx.text(context),
                              letterSpacing: -0.25,
                            ),
                          ),
                          const SizedBox(height: 8),
                          SingleChildScrollView(
                            scrollDirection: Axis.horizontal,
                            child: Row(
                              children: [
                                _TypeChip(_partner.type),
                                const SizedBox(width: 6),
                                StatusPill(_partner.status),
                                const SizedBox(width: 6),
                                StatusPill(_kyc_chip_label(_partner)),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            bottom: PreferredSize(
              preferredSize: const Size.fromHeight(49),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TabBar(
                    controller: _tabs,
                    isScrollable: true,
                    tabAlignment: TabAlignment.start,
                    labelColor: brandRed,
                    unselectedLabelColor: Cx.textMuted(context),
                    indicatorColor: brandRed,
                    labelStyle: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 13,
                    ),
                    unselectedLabelStyle: const TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: 13,
                    ),
                    tabs: [
                      const Tab(text: 'Overview'),
                      Tab(
                        text: _partner.is_distributor
                            ? 'Warehouses'
                            : (_partner.api_type == 'CORPORATE'
                                ? 'Offices'
                                : 'Shop'),
                      ),
                      Tab(text: 'Orders (${_orders.length})'),
                      Tab(text: 'Invoices (${_invoices.length})'),
                      const Tab(text: 'Products'),
                    ],
                  ),
                  Container(
                    height: 1,
                    color: Cx.isDark(context) ? darkEdge : const Color(0xFFE8EAEF),
                  ),
                ],
              ),
            ),
          ),
        ],
        
        body: _loading
            ? const Center(child: CircularProgressIndicator(color: brandRed))
            : _error != null
            ? _ErrorState(message: _error!, onRetry: _load)
            : TabBarView(
                controller: _tabs,
                children: [
                  _overviewTab(),
                  _sitesTab(),
                  _ordersTab(),
                  _invoicesTab(),
                  _productsTab(),
                ],
              ),
      ),
    );
  }
  
  Widget _overviewTab() {
    final ordered =
        _balance['total_ordered_pkr'] ??
        _balance['total_invoiced_pkr'] ??
        _balance['total_debit'];
    final paid = _balance['total_paid_pkr'] ?? _balance['total_credit'];
    final remaining =
        _balance['order_remaining_pkr'] ??
        _balance['balance_pkr'] ??
        _balance['balance_due_pkr'];
    final lastOrder = _orders.isEmpty
        ? null
        : _orders.reduce((a, b) => a.date.isAfter(b.date) ? a : b);

    return RefreshIndicator(
      color: brandRed,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          Row(
            children: [
              Expanded(
                child: _KpiTile(label: 'Ordered', value: _pkr(ordered, compact: true)),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _KpiTile(label: 'Paid', value: _pkr(paid, compact: true)),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: _KpiTile(
                  label: 'Remaining',
                  value: _pkr(remaining, compact: true),
                  accent: (_num(remaining) ?? 0) > 0,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _KpiTile(
                  label: 'Last order',
                  value: lastOrder == null
                      ? '—'
                      : shortDate(lastOrder.date),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 0, label: Text('OneID info')),
              ButtonSegment(value: 1, label: Text('Business')),
            ],
            selected: {_overviewSection},
            onSelectionChanged: (v) =>
                setState(() => _overviewSection = v.first),
            showSelectedIcon: false,
          ),
          const SizedBox(height: 14),
          if (_overviewSection == 0) _oneIdCard() else _businessCard(),
        ],
      ),
    );
  }

  Widget _oneIdCard() => PartnerSurfaceCard(
    child: Column(
      children: [
        _InfoLine(label: 'OneID', value: _partner.oneid.isEmpty ? '—' : _partner.oneid, mono: true),
        _InfoLine(
          label: 'Username',
          value: _partner.oneid_username.isEmpty ? '—' : _partner.oneid_username,
        ),
        _InfoLine(
          label: 'Full name',
          value: _partner.full_name.isEmpty ? _partner.name : _partner.full_name,
        ),
        _InfoLine(label: 'Email', value: _partner.email),
        _InfoLine(label: 'Phone', value: _partner.phone),
        _InfoLine(
          label: 'Phone status',
          value: _partner.phone_verified ? 'Verified' : 'Not verified',
        ),
        _InfoLine(label: 'Partner ID', value: _partner.id, mono: true),
        _InfoLine(label: 'Source', value: _partner.source),
      ],
    ),
  );

  Widget _businessCard() {
    final tax = _partner.raw['tax'] is Map
        ? Map<String, dynamic>.from(_partner.raw['tax'] as Map)
        : <String, dynamic>{};
    final paymentTerms =
        '${_partner.raw['payment_terms'] ?? tax['payment_terms'] ?? ''}';
    return PartnerSurfaceCard(
      child: Column(
        children: [
          _InfoLine(label: 'Company', value: _partner.company.isEmpty ? '—' : _partner.company),
          _InfoLine(label: 'Type', value: _partner.type),
          _InfoLine(label: 'NTN', value: _maskNtn(_partner.ntn)),
          _InfoLine(
            label: 'STRN',
            value: '${tax['strn'] ?? _partner.raw['strn'] ?? '—'}',
          ),
          _InfoLine(label: 'City', value: _partner.city.isEmpty ? '—' : _partner.city),
          _InfoLine(
            label: 'Region',
            value: _partner.region.isEmpty ? '—' : _partner.region,
          ),
          _InfoLine(
            label: 'Address',
            value: _partner.address.isEmpty ? '—' : _partner.address,
          ),
          _InfoLine(
            label: 'Payment terms',
            value: paymentTerms.isEmpty ? '—' : paymentTerms,
          ),
          _InfoLine(
            label: 'Credit limit',
            value: _pkr(_partner.credit_limit_pkr),
          ),
          _InfoLine(label: 'KYC', value: _partner.kycState),
          if (_partner.latitude != null && _partner.longitude != null)
            _InfoLine(
              label: 'GPS',
              value:
                  '${_partner.latitude!.toStringAsFixed(5)}, ${_partner.longitude!.toStringAsFixed(5)}',
            ),
        ],
      ),
    );
  }

  Widget _sitesTab() {
    if (_partner.api_type == 'INSTALLER' || _partner.api_type == 'END_USER') {
      return const _EmptyPanel(
        icon: Icons.store_mall_directory_outlined,
        title: 'Sites not applicable',
        detail: 'This partner type does not use shops or warehouses.',
      );
    }

    final isDistributor = _partner.is_distributor;
    final sites = isDistributor ? _partner.warehouses : _partner.shops;
    final coverages = _partner.coverage_areas;
    final addLabel = isDistributor
        ? 'Add warehouse'
        : (_partner.api_type == 'CORPORATE' ? 'Add office' : 'Add shop');
    final emptyTitle = isDistributor
        ? 'No warehouses yet'
        : (_partner.api_type == 'CORPORATE' ? 'No offices yet' : 'No shops yet');
    final emptyDetail = 'Tap “$addLabel” to register a site for this partner.';

    return RefreshIndicator(
      color: brandRed,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          PrimaryButton(
            label: addLabel,
            icon: Icons.add_rounded,
            onPressed: () => _show_site_form(),
          ),
          const SizedBox(height: 12),
          if (sites.isEmpty)
            _EmptyPanel(
              icon: Icons.storefront_outlined,
              title: emptyTitle,
              detail: emptyDetail,
            )
          else
            for (final site in sites)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: PartnerSurfaceCard(
                  padding: 14,
                  child: InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: () => _show_site_detail(site),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _site_title(site),
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          [
                            '${site['city'] ?? ''}',
                            '${site['province'] ?? site['region'] ?? ''}',
                          ].where((e) => e.trim().isNotEmpty).join(' · '),
                          style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
                        ),
                        if ('${site['address'] ?? ''}'.isNotEmpty) ...[
                          const SizedBox(height: 6),
                          Text(
                            '${site['address']}',
                            style: const TextStyle(fontSize: 12),
                          ),
                        ],
                        if (site['poc'] is Map) ...[
                          const SizedBox(height: 8),
                          Text(
                            'POC · ${site['poc']['fullname'] ?? '—'} · ${site['poc']['phone'] ?? ''}',
                            style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
          if (isDistributor) ...[
            const SizedBox(height: 8),
            const SectionHeading('Coverage areas'),
            const SizedBox(height: 8),
            if (coverages.isEmpty)
              const _EmptyPanel(
                icon: Icons.map_outlined,
                title: 'No coverage areas',
                detail: 'Coverage cities assigned to this distributor.',
              )
            else
              for (final area in coverages)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: PartnerSurfaceCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${area['city'] ?? 'Coverage'}',
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${area['coverage_scope'] ?? 'ENTIRE_CITY'}'
                              .replaceAll('_', ' '),
                          style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                ),
          ],
        ],
      ),
    );
  }
   
  Future<void> _open_create_order() async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => CreateOrderScreen(
          store: widget.store,
          initialPartner: _partner,
        ),
      ),
    );
    if (!mounted) return;
    await _load();
  }

  Future<void> _open_order_detail(SalesOrder order) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => OrderDetailScreen(store: widget.store, order: order),
      ),
    );
    if (!mounted) return;
    await _load();
  }

  Widget _ordersTab() {
    return RefreshIndicator(
      color: brandRed,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          PrimaryButton(
            label: 'Create new order',
            icon: Icons.add_shopping_cart_outlined,
            onPressed: _open_create_order,
          ),
          const SizedBox(height: 12),
          if (_orders.isEmpty)
            const _EmptyPanel(
              icon: Icons.receipt_long_outlined,
              title: 'No orders',
              detail: 'Orders for this partner will appear here.',
            )
          else
            for (final order in _orders)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: PartnerSurfaceCard(
                  padding: 14,
                  child: InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: () => _open_order_detail(order),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                order.id,
                                style: const TextStyle(fontWeight: FontWeight.w800),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                '${shortDate(order.date)} · ${order.source}',
                                style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                              ),
                            ],
                          ),
                        ),
                        StatusPill(order.state),
                        const SizedBox(width: 6),
                        Text(
                          _pkr(order.total, compact: true),
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
        ],
      ),
    );
  }

  Widget _invoicesTab() {
    const paidGreen = Color(0xFF1B7A4A);
    const remainingAmber = Color(0xFFB45309);
    final edge = Cx.isDark(context) ? darkEdge : const Color(0xFFE6E8EE);
    final panel = Cx.isDark(context) ? darkPanel : Colors.white;
    final headerBg = Cx.isDark(context)
        ? darkPanelElevated
        : const Color(0xFFF3F4F7);

    final ordered =
        _balance['total_ordered_pkr'] ??
        _balance['total_invoiced_pkr'] ??
        _balance['total_debit'];
    final paid = _balance['total_paid_pkr'] ?? _balance['total_credit'];
    final remaining =
        _balance['order_remaining_pkr'] ??
        _balance['balance_pkr'] ??
        _balance['balance_due_pkr'];
    final remainingAmt = _num(remaining) ?? 0;

    return RefreshIndicator(
      color: brandRed,
      onRefresh: () async {
        _ledgerLoaded = false;
        await _load();
        if (_invoiceSubview == 1) await _load_ledger();
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          Text(
            'Payments and Invoices',
            style: TextStyle(
              fontWeight: FontWeight.w700,
              fontSize: 14,
              color: Cx.text(context),
              letterSpacing: -0.1,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            'View invoices, payments, and balance for ${_partner.name}.',
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 12,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: _FinanceKpiCard(
                  label: 'Total Ordered',
                  value: _pkr(ordered),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _FinanceKpiCard(
                  label: 'Paid',
                  value: _pkr(paid),
                  valueColor: paidGreen,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _FinanceKpiCard(
                  label: 'Remaining',
                  value: _pkr(remaining),
                  valueColor:
                      remainingAmt > 0 ? remainingAmber : paidGreen,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              _FinanceSectionTab(
                label: 'Invoices',
                icon: Icons.credit_card_outlined,
                active: _invoiceSubview == 0,
                onTap: () => setState(() => _invoiceSubview = 0),
              ),
              const SizedBox(width: 8),
              _FinanceSectionTab(
                label: 'Ledger',
                icon: Icons.menu_book_outlined,
                active: _invoiceSubview == 1,
                onTap: () {
                  setState(() => _invoiceSubview = 1);
                  if (!_ledgerLoaded) _load_ledger();
                },
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (_invoiceSubview == 0) ...[
            if (_invoices.isEmpty)
              const _EmptyPanel(
                icon: Icons.payments_outlined,
                title: 'No invoices',
                detail:
                    'Payments and invoices for this partner will appear here.',
              )
            else
              Container(
                decoration: BoxDecoration(
                  color: panel,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: edge),
                ),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  children: [
                    for (var i = 0; i < _invoices.length; i++) ...[
                      if (i > 0) Divider(height: 1, color: edge),
                      _InvoiceListRow(
                        invoice: _invoices[i],
                        formatWhen: _format_when,
                        formatMoney: _pkr,
                        titleCase: _title,
                        onTap: () => _show_invoice_detail(_invoices[i]),
                      ),
                    ],
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: headerBg,
                        border: Border(top: BorderSide(color: edge)),
                      ),
                      child: Text(
                        '${_invoices.length} record${_invoices.length == 1 ? '' : 's'}',
                        style: TextStyle(
                          color: Cx.textMuted(context),
                          fontSize: 11,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
          ] else ...[
            if (_ledgerLoading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 24),
                child: Center(
                  child: CircularProgressIndicator(color: brandRed),
                ),
              )
            else if (_ledger.isEmpty)
              const _EmptyPanel(
                icon: Icons.account_balance_outlined,
                title: 'No ledger entries',
                detail:
                    'Invoice and payment ledger lines will appear here.',
              )
            else
              Container(
                decoration: BoxDecoration(
                  color: panel,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: edge),
                ),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
                      decoration: BoxDecoration(
                        color: headerBg,
                        border: Border(bottom: BorderSide(color: edge)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Account Ledger',
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 13,
                              color: Cx.text(context),
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            'Full history — invoices (debit), payments (credit), refunds, and reversals.',
                            style: TextStyle(
                              color: Cx.textMuted(context),
                              fontSize: 11,
                              height: 1.35,
                            ),
                          ),
                        ],
                      ),
                    ),
                    for (var i = 0; i < _ledger.length; i++) ...[
                      if (i > 0) Divider(height: 1, color: edge),
                      _LedgerListRow(
                        entry: _ledger[i],
                        formatWhen: _format_when,
                        formatMoney: _pkr,
                      ),
                    ],
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: headerBg,
                        border: Border(top: BorderSide(color: edge)),
                      ),
                      child: Text(
                        '${_ledger.length} record${_ledger.length == 1 ? '' : 's'}',
                        style: TextStyle(
                          color: Cx.textMuted(context),
                          fontSize: 11,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _productsTab() {
    if (!_productsCatalogLoaded && !_productsCatalogLoading) {
      _load_products_catalog();
    }

    final skuMap = <String, _SkuAgg>{};
    for (final order in _orders) {
      for (final line in order.lines) {
        final key = line.variant.isNotEmpty
            ? line.variant.toUpperCase()
            : '${line.sku}|${line.variant}';
        final existing = skuMap[key];
        if (existing == null) {
          skuMap[key] = _SkuAgg(
            sku: line.sku,
            variant: line.variant,
            qty: line.quantity,
            lastPrice: line.price,
          );
        } else {
          existing.qty += line.quantity;
          existing.lastPrice = line.price;
        }
      }
    }
    final ordered = skuMap.values.toList()..sort((a, b) => b.qty.compareTo(a.qty));

    return RefreshIndicator(
      color: brandRed,
      onRefresh: () async {
        _productsCatalogLoaded = false;
        await _load();
        await _load_products_catalog();
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          const SectionHeading('Already ordered'),
          const SizedBox(height: 8),
          if (ordered.isEmpty)
            const _EmptyPanel(
              icon: Icons.inventory_2_outlined,
              title: 'No ordered products',
              detail: 'SKUs from this partner’s past orders will show here.',
            )
          else
            for (final item in ordered)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: PartnerSurfaceCard(
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item.sku.isEmpty ? 'SKU' : item.sku,
                              style: const TextStyle(fontWeight: FontWeight.w800),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              item.variant,
                              style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
                            ),
                          ],
                        ),
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            'Qty ${item.qty}',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          Text(
                            _pkr(item.lastPrice, compact: true),
                            style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
          const SizedBox(height: 16),
          const SectionHeading('Available catalogue'),
          const SizedBox(height: 8),
          if (_productsCatalogLoading)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 20),
              child: Center(child: CircularProgressIndicator(color: brandRed)),
            )
          else if (_catalogAvailable.isEmpty)
            const _EmptyPanel(
              icon: Icons.battery_charging_full_outlined,
              title: 'No extra catalogue items',
              detail: 'All listed products may already be ordered by this partner.',
            )
          else
            for (final product in _catalogAvailable)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: PartnerSurfaceCard(
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${product['product_name'] ?? product['name'] ?? product['key']}',
                              style: const TextStyle(fontWeight: FontWeight.w800),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              '${product['sku_code'] ?? product['variant_key'] ?? ''}',
                              style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
                            ),
                          ],
                        ),
                      ),
                      if (_num(product['unit_price_pkr']) != null)
                        Text(
                          _pkr(product['unit_price_pkr'], compact: true),
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
                        ),
                    ],
                  ),
                ),
              ),
        ],
      ),
    );
  }

  String _site_title(Map<String, dynamic> site) {
    return '${site['shop_name'] ?? site['warehouse_name'] ?? site['name'] ?? 'Site'}';
  }

  String? _site_id(Map<String, dynamic> site) {
    final id = '${site['_id'] ?? site['id'] ?? ''}'.trim();
    return id.isEmpty ? null : id;
  }

  String _format_when(dynamic value) {
    final when = DateTime.tryParse('$value')?.toLocal();
    if (when == null) return '—';
    return shortDate(when);
  }

  Future<void> _load_ledger() async {
    setState(() => _ledgerLoading = true);
    try {
      var result = await widget.store.api.fetch_invoice_ledger(
        partner_id: _partner.id,
      );
      if (result.items.isEmpty) {
        result = await widget.store.api.fetch_partner_ledger(
          partner_id: _partner.id,
        );
      }
      if (!mounted) return;
      setState(() {
        _ledger = result.items;
        _ledgerLoaded = true;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _ledger = []);
    } finally {
      if (mounted) setState(() => _ledgerLoading = false);
    }
  }

  Future<void> _load_products_catalog() async {
    setState(() => _productsCatalogLoading = true);
    try {
      final ordered_keys = <String>{};
      for (final order in _orders) {
        for (final line in order.lines) {
          if (line.variant.isNotEmpty) {
            ordered_keys.add(line.variant.toUpperCase());
          }
          if (line.sku.isNotEmpty) {
            ordered_keys.add(line.sku.toUpperCase());
          }
        }
      }

      final available = <String, Map<String, dynamic>>{};

      void upsert(Map<String, dynamic> raw) {
        final key =
            '${raw['variant_key'] ?? raw['key'] ?? raw['sku_code'] ?? ''}'
                .trim()
                .toUpperCase();
        if (key.isEmpty) return;
        if (ordered_keys.contains(key)) return;
        if (ordered_keys.contains('${raw['sku_code'] ?? ''}'.toUpperCase())) {
          return;
        }
        if (available.containsKey(key)) return;
        final price = _num(
          raw['default_unit_price_pkr'] ??
              raw['unit_price_pkr'] ??
              raw['list_price_pkr'] ??
              raw['price'],
        );
        available[key] = {
          'key': key,
          'variant_key': key,
          'product_name':
              raw['product_name'] ?? raw['name'] ?? raw['label'] ?? key,
          'sku_code': raw['sku_code'] ?? raw['product_code'],
          'unit_price_pkr': price,
        };
      }

      final orderCatalog = await widget.store.api.fetch_order_catalog(
        partner_type: _partner.api_type,
      );
      final variants = (orderCatalog['variants'] as List?) ?? const [];
      for (final v in variants.whereType<Map>()) {
        upsert(Map<String, dynamic>.from(v));
      }

      final productCatalog = await widget.store.api.fetch_product_catalog();
      for (final p in productCatalog.items) {
        if ('${p['status'] ?? ''}'.toLowerCase() == 'draft') continue;
        upsert(p);
      }

      for (final v in battery_po_variants) {
        upsert({
          'variant_key': v.variant_key,
          'product_name': v.product_name,
          'sku_code': v.sku_code,
          'default_unit_price_pkr': v.default_unit_price_pkr,
        });
      }

      final list = available.values.toList()
        ..sort(
          (a, b) => '${a['product_name']}'.compareTo('${b['product_name']}'),
        );

      if (!mounted) return;
      setState(() {
        _catalogAvailable = list;
        _productsCatalogLoaded = true;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _catalogAvailable = []);
    } finally {
      if (mounted) setState(() => _productsCatalogLoading = false);
    }
  }

  dynamic _firstPresent(Map<String, dynamic> a, Map<String, dynamic> b, List<String> keys) {
    for (final key in keys) {
      final fromA = a[key];
      if (fromA != null && '$fromA'.trim().isNotEmpty && '$fromA' != 'null') {
        return fromA;
      }
      final fromB = b[key];
      if (fromB != null && '$fromB'.trim().isNotEmpty && '$fromB' != 'null') {
        return fromB;
      }
    }
    return null;
  }

  List<Map<String, dynamic>> _asMapList(dynamic raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<void> _show_invoice_detail(Map<String, dynamic> invoice) async {
    final ref =
        '${invoice['_id'] ?? invoice['id'] ?? invoice['invoice_number'] ?? ''}'
            .trim();
    if (ref.isEmpty) return;

    // Keep list-row values as baseline. An empty/failed detail fetch must not
    // wipe invoice_number, totals, or dates that were already on the card.
    final base = Map<String, dynamic>.from(invoice);
    var fetched = <String, dynamic>{};
    try {
      fetched = await widget.store.api.fetch_invoice(ref);
    } catch (_) {}

    final detail = Map<String, dynamic>.from(base);
    for (final entry in fetched.entries) {
      final value = entry.value;
      if (value == null) continue;
      if (value is String && value.trim().isEmpty) continue;
      if (value is List &&
          value.isEmpty &&
          detail[entry.key] is List &&
          (detail[entry.key] as List).isNotEmpty) {
        continue;
      }
      detail[entry.key] = value;
    }

    if (!mounted) return;
    final number =
        '${_firstPresent(detail, base, ['invoice_number', 'number', 'finance_invoice_number']) ?? ref}';
    final status =
        '${_firstPresent(detail, base, ['status', 'state']) ?? '—'}';
    final amount = _firstPresent(detail, base, [
      'grand_total_pkr',
      'total_pkr',
      'amount_pkr',
      'total_amount_pkr',
      'invoice_total_pkr',
    ]);
    final paid = _firstPresent(detail, base, [
      'amount_paid_pkr',
      'paid_pkr',
      'total_paid_pkr',
    ]);
    final remaining = _firstPresent(detail, base, [
      'outstanding_amount_pkr',
      'balance_due_pkr',
      'remaining_pkr',
      'amount_due_pkr',
    ]);
    final amountNum = _num(amount);
    final paidNum = _num(paid) ?? 0;
    final remainingAmt = _num(remaining) ??
        (amountNum == null ? null : (amountNum - paidNum));
    final orderNumber =
        '${_firstPresent(detail, base, ['order_number', 'po_number', 'sales_order_number']) ?? ''}'
            .trim();
    final issuedAt = _firstPresent(detail, base, [
      'invoice_date',
      'issued_at',
      'created_at',
      'updated_at',
    ]);
    final lines = _asMapList(
      detail['lines'] ??
          detail['line_items'] ??
          detail['items'] ??
          base['lines'] ??
          base['line_items'],
    );
    final payments = _asMapList(detail['payments'] ?? base['payments'])
        .where((p) => '${p['status'] ?? ''}'.toUpperCase() != 'FAILED')
        .toList();

    const paidGreen = Color(0xFF1B7A4A);
    const remainingAmber = Color(0xFFB45309);

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) {
        final edge = Cx.isDark(ctx) ? darkEdge : const Color(0xFFE6E8EE);
        final muted = Cx.textMuted(ctx);
        return SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              16,
              4,
              16,
              MediaQuery.viewInsetsOf(ctx).bottom + 20,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              number,
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 16,
                                fontFamily: 'monospace',
                                color: Cx.text(ctx),
                              ),
                            ),
                            if (orderNumber.isNotEmpty) ...[
                              const SizedBox(height: 3),
                              Text(
                                'Order $orderNumber',
                                style: TextStyle(color: muted, fontSize: 11),
                              ),
                            ],
                          ],
                        ),
                      ),
                      _InvoiceStatusBadge(_title(status)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    _format_when(issuedAt),
                    style: TextStyle(color: muted, fontSize: 12),
                  ),
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: edge),
                      color: Cx.isDark(ctx)
                          ? darkPanelElevated
                          : const Color(0xFFF8F9FB),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: _FinanceMiniStat(
                            label: 'Invoice Total',
                            value: _pkr(amount),
                          ),
                        ),
                        Expanded(
                          child: _FinanceMiniStat(
                            label: 'Paid',
                            value: _pkr(paid ?? 0),
                            valueColor: paidGreen,
                          ),
                        ),
                        Expanded(
                          child: _FinanceMiniStat(
                            label: 'Remaining',
                            value: _pkr(remainingAmt),
                            valueColor: (remainingAmt ?? 0) > 0
                                ? remainingAmber
                                : paidGreen,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    'PRODUCTS ON THIS INVOICE',
                    style: TextStyle(
                      color: muted,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.6,
                    ),
                  ),
                  const SizedBox(height: 8),
                  if (lines.isEmpty)
                    Text(
                      'No product lines on this invoice.',
                      style: TextStyle(color: muted, fontSize: 12),
                    )
                  else
                    Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: edge),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: Column(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 8,
                            ),
                            color: Cx.isDark(ctx)
                                ? darkPanelElevated
                                : const Color(0xFFF3F4F7),
                            child: Row(
                              children: [
                                Expanded(
                                  flex: 3,
                                  child: Text(
                                    'PRODUCT',
                                    style: TextStyle(
                                      color: muted,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                                Expanded(
                                  child: Text(
                                    'QTY',
                                    textAlign: TextAlign.center,
                                    style: TextStyle(
                                      color: muted,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                                Expanded(
                                  flex: 2,
                                  child: Text(
                                    'LINE TOTAL',
                                    textAlign: TextAlign.right,
                                    style: TextStyle(
                                      color: muted,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          for (var i = 0; i < lines.length; i++) ...[
                            if (i > 0) Divider(height: 1, color: edge),
                            Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 10,
                              ),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    flex: 3,
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          '${lines[i]['product_name'] ?? lines[i]['description'] ?? 'Product'}',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w600,
                                            fontSize: 12,
                                          ),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          '${lines[i]['sku'] ?? lines[i]['sku_code'] ?? '—'}',
                                          style: TextStyle(
                                            color: muted,
                                            fontSize: 11,
                                            fontFamily: 'monospace',
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Expanded(
                                    child: Text(
                                      '${lines[i]['quantity'] ?? '—'}',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        color: muted,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    flex: 2,
                                    child: Text(
                                      _pkr(
                                        lines[i]['line_total'] ??
                                            lines[i]['line_total_pkr'],
                                      ),
                                      textAlign: TextAlign.right,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  const SizedBox(height: 8),
                  Text(
                    'Payments reduce the remaining balance on the invoice.',
                    style: TextStyle(color: muted, fontSize: 10, height: 1.35),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'PAYMENTS ON THIS INVOICE',
                    style: TextStyle(
                      color: muted,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.6,
                    ),
                  ),
                  const SizedBox(height: 8),
                  if (payments.isEmpty)
                    Text(
                      'No payments recorded yet for this invoice.',
                      style: TextStyle(color: muted, fontSize: 12),
                    )
                  else
                    for (final payment in payments)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                '${payment['payment_number'] ?? payment['transaction_reference'] ?? 'Payment'}',
                                style: TextStyle(
                                  fontFamily: 'monospace',
                                  fontSize: 12,
                                  color: brandRed,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                            Text(
                              _pkr(payment['amount_pkr'] ?? payment['amount']),
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 12,
                                color: paidGreen,
                              ),
                            ),
                          ],
                        ),
                      ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Future<void> _show_site_detail(Map<String, dynamic> site) async {
    final siteId = _site_id(site);
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                _site_title(site),
                style: Theme.of(ctx).textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 12),
              _InfoLine(label: 'City', value: '${site['city'] ?? '—'}'),
              _InfoLine(
                label: 'Province',
                value: '${site['province'] ?? site['region'] ?? '—'}',
              ),
              _InfoLine(label: 'Address', value: '${site['address'] ?? '—'}'),
              if (site['poc'] is Map) ...[
                _InfoLine(
                  label: 'POC',
                  value: '${site['poc']['fullname'] ?? '—'}',
                ),
                _InfoLine(
                  label: 'Phone',
                  value: '${site['poc']['phone'] ?? '—'}',
                ),
              ],
              const SizedBox(height: 14),
              PrimaryButton(
                label: 'Edit',
                icon: Icons.edit_outlined,
                enabled: siteId != null,
                onPressed: () {
                  Navigator.pop(ctx);
                  _show_site_form(existing: site);
                },
              ),
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: siteId == null
                    ? null
                    : () async {
                        Navigator.pop(ctx);
                        await _confirm_delete_site(site, siteId);
                      },
                icon: const Icon(Icons.delete_outline_rounded),
                label: const Text('Delete'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: brandRed,
                  minimumSize: const Size.fromHeight(48),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  LatLng? _site_pin_from(Map<String, dynamic>? existing) {
    if (existing == null) return null;
    final pin = existing['location_pin'] ?? existing['location'];
    if (pin is Map) {
      final lat = pin['lat'] ?? pin['latitude'];
      final lng = pin['lng'] ?? pin['lon'] ?? pin['longitude'];
      final latN = lat is num ? lat.toDouble() : double.tryParse('$lat');
      final lngN = lng is num ? lng.toDouble() : double.tryParse('$lng');
      if (latN != null && lngN != null) return LatLng(latN, lngN);
      final coords = pin['coordinates'];
      if (coords is List && coords.length >= 2) {
        final cLng = coords[0] is num
            ? (coords[0] as num).toDouble()
            : double.tryParse('${coords[0]}');
        final cLat = coords[1] is num
            ? (coords[1] as num).toDouble()
            : double.tryParse('${coords[1]}');
        if (cLat != null && cLng != null) return LatLng(cLat, cLng);
      }
    }
    final flatLat = existing['lat'] ?? existing['latitude'];
    final flatLng = existing['lng'] ?? existing['longitude'];
    final latN =
        flatLat is num ? flatLat.toDouble() : double.tryParse('$flatLat');
    final lngN =
        flatLng is num ? flatLng.toDouble() : double.tryParse('$flatLng');
    if (latN != null && lngN != null) return LatLng(latN, lngN);
    return null;
  }

  Future<String> _reverse_geocode(double lat, double lng) async {
    try {
      final uri = Uri.https('nominatim.openstreetmap.org', '/reverse', {
        'format': 'jsonv2',
        'lat': '$lat',
        'lon': '$lng',
        'zoom': '18',
        'addressdetails': '1',
      });
      final response = await http
          .get(
            uri,
            headers: {
              'Accept': 'application/json',
              'User-Agent': 'ChargeXSalesMobile/1.0 (partner-sites)',
            },
          )
          .timeout(const Duration(seconds: 6));
      if (response.statusCode < 200 || response.statusCode >= 300) return '';
      final decoded = jsonDecode(response.body);
      if (decoded is! Map) return '';
      final display = '${decoded['display_name'] ?? ''}'.trim();
      return display;
    } catch (_) {
      return '';
    }
  }

  Future<void> _show_site_form({Map<String, dynamic>? existing}) async {
    final isDistributor = _partner.is_distributor;
    final name = TextEditingController(
      text: isDistributor
          ? '${existing?['warehouse_name'] ?? ''}'
          : '${existing?['shop_name'] ?? ''}',
    );
    final address = TextEditingController(text: '${existing?['address'] ?? ''}');
    final city = TextEditingController(text: '${existing?['city'] ?? ''}');
    final province = TextEditingController(
      text: '${existing?['province'] ?? existing?['region'] ?? ''}',
    );
    final pocName = TextEditingController(
      text: existing?['poc'] is Map
          ? '${existing!['poc']['fullname'] ?? ''}'
          : '',
    );
    final pocPhone = TextEditingController(
      text: existing?['poc'] is Map ? '${existing!['poc']['phone'] ?? ''}' : '',
    );
    var saving = false;
    var locating = false;
    LatLng? pin = _site_pin_from(existing);
    final mapController = MapController();
    final editing = existing != null;
    final siteId = existing == null ? null : _site_id(existing);

    Future<void> applyPin(
      LatLng next,
      StateSetter setSheet, {
      bool fillAddress = true,
    }) async {
      setSheet(() => pin = next);
      mapController.move(next, 15);
      if (!fillAddress) return;
      final resolved = await _reverse_geocode(next.latitude, next.longitude);
      if (resolved.isNotEmpty) {
        address.text = resolved;
        setSheet(() {});
      }
    }

    Future<void> useCurrentLocation(StateSetter setSheet) async {
      setSheet(() => locating = true);
      try {
        final enabled = await Geolocator.isLocationServiceEnabled();
        if (!enabled) {
          if (mounted) {
            CxToast.error(
              context,
              title: 'Location off',
              message: 'Turn on device location services and try again.',
            );
          }
          return;
        }
        var permission = await Geolocator.checkPermission();
        if (permission == LocationPermission.denied) {
          permission = await Geolocator.requestPermission();
        }
        if (permission == LocationPermission.denied ||
            permission == LocationPermission.deniedForever) {
          if (mounted) {
            CxToast.error(
              context,
              title: 'Permission needed',
              message: 'Allow location access to pin the site.',
            );
          }
          return;
        }
        final position = await Geolocator.getCurrentPosition();
        await applyPin(
          LatLng(position.latitude, position.longitude),
          setSheet,
        );
      } catch (e) {
        if (mounted) {
          CxToast.error(
            context,
            title: 'Location failed',
            message: '$e',
          );
        }
      } finally {
        setSheet(() => locating = false);
      }
    }

    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            8,
            20,
            MediaQuery.viewInsetsOf(ctx).bottom + 24,
          ),
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  editing
                      ? (isDistributor ? 'Edit warehouse' : 'Edit shop')
                      : (isDistributor ? 'Add warehouse' : 'Add shop'),
                  style: Theme.of(ctx).textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 14),
                AppField(
                  label: isDistributor ? 'Warehouse name' : 'Shop name',
                  controller: name,
                ),
                AppField(label: 'Address', controller: address, maxLines: 2),
                AppField(label: 'City', controller: city),
                AppField(label: 'Province / region', controller: province),
                AppField(label: 'POC full name', controller: pocName),
                AppField(
                  label: 'POC phone',
                  controller: pocPhone,
                  keyboardType: TextInputType.phone,
                ),
                const SizedBox(height: 6),
                Text(
                  'Location pin',
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                    color: Cx.text(ctx),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Tap the map to drop a pin, or use current location.',
                  style: TextStyle(
                    fontSize: 11,
                    color: Cx.textMuted(ctx),
                  ),
                ),
                const SizedBox(height: 8),
                SizedBox(
                  height: 220,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: FlutterMap(
                      mapController: mapController,
                      options: MapOptions(
                        initialCenter:
                            pin ?? const LatLng(31.5204, 74.3587),
                        initialZoom: pin == null ? 5.5 : 15,
                        onTap: (_, point) => applyPin(point, setSheet),
                      ),
                      children: [
                        TileLayer(
                          urlTemplate:
                              'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                          userAgentPackageName: 'pk.chargex.sales',
                        ),
                        if (pin != null)
                          MarkerLayer(
                            markers: [
                              Marker(
                                point: pin!,
                                width: 42,
                                height: 48,
                                child: const Icon(
                                  Icons.location_pin,
                                  color: brandRed,
                                  size: 42,
                                ),
                              ),
                            ],
                          ),
                      ],
                    ),
                  ),
                ),
                if (pin != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(
                      'Pinned: ${pin!.latitude.toStringAsFixed(6)}, ${pin!.longitude.toStringAsFixed(6)}',
                      style: TextStyle(
                        color: Cx.textMuted(ctx),
                        fontSize: 11,
                      ),
                    ),
                  ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: locating ? null : () => useCurrentLocation(setSheet),
                  icon: locating
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.my_location_rounded),
                  label: Text(
                    locating ? 'Getting location…' : 'Use current location',
                  ),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(44),
                  ),
                ),
                const SizedBox(height: 12),
                PrimaryButton(
                  label: saving ? 'Saving…' : (editing ? 'Save changes' : 'Add site'),
                  icon: Icons.save_outlined,
                  enabled: !saving,
                  onPressed: () async {
                    if (name.text.trim().isEmpty ||
                        city.text.trim().isEmpty ||
                        province.text.trim().isEmpty) {
                      CxToast.error(
                        ctx,
                        title: 'Check required fields',
                        message: 'Name, city, and province are required.',
                      );
                      return;
                    }
                    if (pin == null) {
                      CxToast.error(
                        ctx,
                        title: 'Pin required',
                        message:
                            'Drop a pin on the map or use current location.',
                      );
                      return;
                    }
                    setSheet(() => saving = true);
                    try {
                      final locationPin = {
                        'lat': pin!.latitude,
                        'lng': pin!.longitude,
                      };
                      if (isDistributor) {
                        final payload = {
                          'warehouse_name': name.text.trim(),
                          'address': address.text.trim(),
                          'city': city.text.trim(),
                          'province': province.text.trim(),
                          'location_pin': locationPin,
                          'poc': {
                            'fullname': pocName.text.trim(),
                            'phone': pocPhone.text.trim(),
                          },
                        };
                        if (editing && siteId != null) {
                          await widget.store.api.update_distributor_warehouse(
                            distributor_id: _partner.id,
                            warehouse_id: siteId,
                            warehouse: payload,
                          );
                        } else {
                          await widget.store.api.add_distributor_warehouse(
                            distributor_id: _partner.id,
                            warehouse: payload,
                          );
                        }
                      } else {
                        final payload = {
                          'shop_name': name.text.trim(),
                          'address': address.text.trim(),
                          'city': city.text.trim(),
                          'province': province.text.trim(),
                          'location_pin': locationPin,
                          'poc': {
                            'fullname': pocName.text.trim(),
                            'phone': pocPhone.text.trim(),
                          },
                        };
                        if (editing && siteId != null) {
                          await widget.store.api.update_retailer_shop(
                            retailer_id: _partner.id,
                            shop_id: siteId,
                            shop: payload,
                          );
                        } else {
                          await widget.store.api.add_retailer_shop(
                            retailer_id: _partner.id,
                            shop: payload,
                          );
                        }
                      }
                      if (ctx.mounted) Navigator.pop(ctx, true);
                    } on ApiException catch (e) {
                      if (ctx.mounted) {
                        CxToast.error(ctx, title: 'Save failed', message: e.message);
                      }
                    } catch (e) {
                      if (ctx.mounted) {
                        CxToast.error(ctx, title: 'Save failed', message: '$e');
                      }
                    } finally {
                      setSheet(() => saving = false);
                    }
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );

    mapController.dispose();
    for (final c in [name, address, city, province, pocName, pocPhone]) {
      c.dispose();
    }
    if (saved == true) await _load();
  }

  Future<void> _confirm_delete_site(
    Map<String, dynamic> site,
    String siteId,
  ) async {
    final title = _site_title(site);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete site?'),
        content: Text('Delete $title? This cannot be undone.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: FilledButton.styleFrom(backgroundColor: brandRed),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      if (_partner.is_distributor) {
        await widget.store.api.delete_distributor_warehouse(
          distributor_id: _partner.id,
          warehouse_id: siteId,
        );
      } else {
        await widget.store.api.delete_retailer_shop(
          retailer_id: _partner.id,
          shop_id: siteId,
        );
      }
      await _load();
      if (!mounted) return;
      CxToast.success(context, title: 'Deleted', message: '$title was removed.');
    } on ApiException catch (e) {
      if (!mounted) return;
      CxToast.error(context, title: 'Delete failed', message: e.message);
    }
  }

  Future<void> _verifyPhone() async {
    final otpController = TextEditingController();
    String? challengeId;
    var sending = false;
    var verifying = false;
    String? notice;
    var sheetClosed = false;

    void safeSetSheet(StateSetter setSheet, VoidCallback fn) {
      if (sheetClosed) return;
      setSheet(fn);
    }

    final verified = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            8,
            20,
            MediaQuery.viewInsetsOf(ctx).bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Verify phone',
                style: Theme.of(ctx).textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                _partner.phone,
                style: TextStyle(color: Cx.textMuted(context)),
              ),
              const SizedBox(height: 14),
              if (notice != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(notice!, style: const TextStyle(color: brandRed)),
                ),
              if (challengeId == null)
                PrimaryButton(
                  label: sending ? 'Sending…' : 'Send OTP',
                  icon: Icons.sms_outlined,
                  enabled: !sending,
                  onPressed: () async {
                    safeSetSheet(setSheet, () {
                      sending = true;
                      notice = null;
                    });
                    try {
                      final result = await widget.store.api
                          .send_partner_phone_otp(_partner.id);
                      if (sheetClosed || !ctx.mounted) return;
                      challengeId =
                          '${result['challenge_id'] ?? result['id'] ?? ''}';
                      if (challengeId!.isEmpty) {
                        notice = 'OTP sent, but no challenge id returned.';
                      }
                    } on ApiException catch (e) {
                      notice = e.message;
                    } catch (e) {
                      notice = '$e';
                    } finally {
                      safeSetSheet(setSheet, () => sending = false);
                    }
                  },
                )
              else ...[
                AppField(
                  label: 'OTP code',
                  controller: otpController,
                  keyboardType: TextInputType.number,
                ),
                PrimaryButton(
                  label: verifying ? 'Verifying…' : 'Verify',
                  icon: Icons.verified_outlined,
                  enabled: !verifying,
                  onPressed: () async {
                    safeSetSheet(setSheet, () {
                      verifying = true;
                      notice = null;
                    });
                    try {
                      await widget.store.api.verify_partner_phone_otp(
                        partner_id: _partner.id,
                        challenge_id: challengeId!,
                        otp: otpController.text.trim(),
                      );
                      if (!ctx.mounted) return;
                      Navigator.of(ctx).pop(true);
                    } on ApiException catch (e) {
                      if (sheetClosed || !ctx.mounted) return;
                      safeSetSheet(setSheet, () {
                        verifying = false;
                        notice = e.message;
                      });
                    } catch (e) {
                      if (sheetClosed || !ctx.mounted) return;
                      safeSetSheet(setSheet, () {
                        verifying = false;
                        notice = '$e';
                      });
                    }
                  },
                ),
              ],
            ],
          ),
        ),
      ),
    ).whenComplete(() {
      sheetClosed = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        otpController.dispose();
      });
    });

    if (!mounted || verified != true) return;
    await _load();
    if (!mounted) return;
    CxToast.success(
      context,
      title: 'Phone verified',
      message: 'Mobile number verified successfully.',
    );
  }

  Future<void> _showCredit() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) {
        var credit = Map<String, dynamic>.from(_credit);
        var loading = true;
        String? loadError;
        var started = false;

        return StatefulBuilder(
          builder: (sheetContext, setSheet) {
            Future<void> refreshCredit({bool silent = false}) async {
              if (!silent) {
                setSheet(() {
                  loading = true;
                  loadError = null;
                });
              }
              try {
                final fresh = await widget.store.api.fetch_credit_summary(
                  _partner.id,
                );
                if (!sheetContext.mounted) return;
                if (!sheetContext.mounted) return;
                // Cache for next open without parent setState (avoids
                // rebuilding the sheet route mid-update).
                _credit = Map<String, dynamic>.from(fresh);
                setSheet(() {
                  credit = fresh;
                  loading = false;
                  loadError = null;
                });
              } on ApiException catch (e) {
                if (!sheetContext.mounted) return;
                setSheet(() {
                  loading = false;
                  loadError = e.message;
                });
              } catch (e) {
                if (!sheetContext.mounted) return;
                setSheet(() {
                  loading = false;
                  loadError = '$e';
                });
              }
            }

            if (!started) {
              started = true;
              WidgetsBinding.instance.addPostFrameCallback((_) {
                refreshCredit();
              });
            }

            String firstNonEmpty(List<dynamic> values) {
              for (final value in values) {
                final text = '$value'.trim();
                if (text.isNotEmpty) return text;
              }
              return '';
            }

            final merged = <String, dynamic>{
              ..._partner.raw,
              ...credit,
              'credit_limit_pkr': credit['credit_limit_pkr'] ??
                  credit['limit_pkr'] ??
                  _partner.credit_limit_pkr,
              'credit_requested_pkr': credit['credit_requested_pkr'] ??
                  credit['requested_pkr'] ??
                  _partner.raw['credit_requested_pkr'],
              'credit_status': firstNonEmpty([
                credit['credit_status'],
                credit['credit_state'],
                credit['status'],
                _partner.raw['credit_status'],
                _partner.raw['credit_state'],
              ]),
            };
            final creditMeta = resolve_partner_credit(merged);
            final limit = credit['credit_limit_pkr'] ??
                credit['limit_pkr'] ??
                _partner.credit_limit_pkr;
            final used = credit['credit_used_pkr'] ?? credit['used_pkr'];
            final available =
                credit['credit_available_pkr'] ?? credit['available_pkr'];
            final timeline = ((credit['timeline'] as List?) ?? const [])
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList();
            // Always surface one of: Approved / Pending / Rejected / No credit.
            final statusLabel = creditMeta.label;
            final limitLabel =
                creditMeta.approved ? 'Limit' : 'Requested';
            final limitValue = creditMeta.approved
                ? limit
                : (creditMeta.requested > 0
                    ? creditMeta.requested
                    : limit);

            Future<void> approveOrUpdate({required bool pending}) async {
              final limitCtrl = TextEditingController(
                text: pending
                    ? '${creditMeta.requested > 0 ? creditMeta.requested : creditMeta.limit}'
                    : '${_num(limit) ?? 0}',
              );
              final noteCtrl = TextEditingController();
              var busy = false;
              var submitted = false;

              final ok = await showDialog<bool>(
                context: sheetContext,
                builder: (dlg) => StatefulBuilder(
                  builder: (dlg, setDlg) => AlertDialog(
                    title: Text(
                      pending
                          ? 'Review and approve credit'
                          : (creditMeta.status == 'NONE'
                              ? 'Set credit limit'
                              : 'Update credit limit'),
                    ),
                    content: SingleChildScrollView(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          AppField(
                            label: 'Credit limit (PKR)',
                            controller: limitCtrl,
                            keyboardType: TextInputType.number,
                          ),
                          AppField(
                            label: 'Note',
                            controller: noteCtrl,
                            maxLines: 2,
                          ),
                        ],
                      ),
                    ),
                    actions: [
                      TextButton(
                        onPressed: busy
                            ? null
                            : () => Navigator.pop(dlg, false),
                        child: const Text('Cancel'),
                      ),
                      FilledButton(
                        onPressed: busy
                            ? null
                            : () async {
                                final parsed = _num(limitCtrl.text.trim());
                                if (parsed == null || parsed < 0) {
                                  CxToast.error(
                                    dlg,
                                    title: 'Invalid amount',
                                    message: 'Enter a valid credit limit.',
                                  );
                                  return;
                                }
                                setDlg(() => busy = true);
                                try {
                                  await widget.store.api.update_partner_credit(
                                    partner_id: _partner.id,
                                    credit_limit_pkr: parsed,
                                    credit_limit_note: noteCtrl.text.trim(),
                                  );
                                  submitted = true;
                                  if (dlg.mounted) Navigator.pop(dlg, true);
                                } on ApiException catch (e) {
                                  if (!dlg.mounted) return;
                                  setDlg(() => busy = false);
                                  CxToast.error(
                                    dlg,
                                    title: 'Update failed',
                                    message: e.message,
                                  );
                                } catch (e) {
                                  if (!dlg.mounted) return;
                                  setDlg(() => busy = false);
                                  CxToast.error(
                                    dlg,
                                    title: 'Update failed',
                                    message: '$e',
                                  );
                                }
                              },
                        child: Text(
                          busy
                              ? (pending ? 'Approving…' : 'Saving…')
                              : (pending ? 'Approve' : 'Save'),
                        ),
                      ),
                    ],
                  ),
                ),
              );
              WidgetsBinding.instance.addPostFrameCallback((_) {
                limitCtrl.dispose();
                noteCtrl.dispose();
              });
              if ((ok == true || submitted) && sheetContext.mounted) {
                await refreshCredit(silent: false);
              }
            }

            Future<void> recordRepayment() async {
              final manualUsed = _num(
                    credit['credit_manual_used_pkr'] ??
                        credit['manual_used_pkr'] ??
                        _partner.raw['credit_manual_used_pkr'],
                  ) ??
                  0;
              final amountCtrl = TextEditingController();
              final noteCtrl = TextEditingController();
              var busy = false;
              var submitted = false;

              final ok = await showDialog<bool>(
                context: sheetContext,
                builder: (dlg) => StatefulBuilder(
                  builder: (dlg, setDlg) => AlertDialog(
                    title: const Text('Record repayment'),
                    content: SingleChildScrollView(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            manualUsed > 0
                                ? 'Max repayable (manual usage): ${_pkr(manualUsed)}'
                                : 'No manual usage to reduce. Invoice usage frees when invoices are paid.',
                            style: TextStyle(
                              fontSize: 12,
                              color: Cx.textMuted(dlg),
                            ),
                          ),
                          const SizedBox(height: 10),
                          AppField(
                            label: 'Amount (PKR)',
                            controller: amountCtrl,
                            keyboardType: TextInputType.number,
                          ),
                          AppField(
                            label: 'Note',
                            controller: noteCtrl,
                            maxLines: 2,
                          ),
                        ],
                      ),
                    ),
                    actions: [
                      TextButton(
                        onPressed: busy
                            ? null
                            : () => Navigator.pop(dlg, false),
                        child: const Text('Cancel'),
                      ),
                      FilledButton(
                        onPressed: busy
                            ? null
                            : () async {
                                final parsed = _num(amountCtrl.text.trim());
                                if (parsed == null || parsed <= 0) {
                                  CxToast.error(
                                    dlg,
                                    title: 'Invalid amount',
                                    message:
                                        'Enter an amount greater than zero.',
                                  );
                                  return;
                                }
                                if (!(manualUsed > 0)) {
                                  CxToast.error(
                                    dlg,
                                    title: 'Nothing to repay',
                                    message:
                                        'No manual usage to reduce. Used from invoices frees when invoices are paid.',
                                  );
                                  return;
                                }
                                if (parsed > manualUsed) {
                                  CxToast.error(
                                    dlg,
                                    title: 'Amount too large',
                                    message:
                                        'Cannot reduce more than manual used on file (${_pkr(manualUsed)}).',
                                  );
                                  return;
                                }
                                setDlg(() => busy = true);
                                try {
                                  await widget.store.api
                                      .record_partner_credit_usage(
                                    partner_id: _partner.id,
                                    amount_pkr: parsed,
                                    kind: 'RELEASE',
                                    note: noteCtrl.text.trim(),
                                  );
                                  submitted = true;
                                  if (dlg.mounted) Navigator.pop(dlg, true);
                                } on ApiException catch (e) {
                                  if (!dlg.mounted) return;
                                  setDlg(() => busy = false);
                                  CxToast.error(
                                    dlg,
                                    title: 'Failed',
                                    message: e.message,
                                  );
                                } catch (e) {
                                  if (!dlg.mounted) return;
                                  setDlg(() => busy = false);
                                  CxToast.error(
                                    dlg,
                                    title: 'Failed',
                                    message: '$e',
                                  );
                                }
                              },
                        child: Text(busy ? 'Recording…' : 'Record'),
                      ),
                    ],
                  ),
                ),
              );
              WidgetsBinding.instance.addPostFrameCallback((_) {
                amountCtrl.dispose();
                noteCtrl.dispose();
              });
              if ((ok == true || submitted) && sheetContext.mounted) {
                await refreshCredit(silent: false);
              }
            }

            return SafeArea(
              child: SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(
                  20,
                  8,
                  20,
                  MediaQuery.viewInsetsOf(sheetContext).bottom + 24,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Partner credit',
                      style: Theme.of(sheetContext)
                          .textTheme
                          .titleLarge
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      creditMeta.label,
                      style: TextStyle(
                        color: Cx.textMuted(sheetContext),
                        fontSize: 12,
                      ),
                    ),
                    if (loading) ...[
                      const SizedBox(height: 12),
                      const LinearProgressIndicator(
                        color: brandRed,
                        minHeight: 2,
                      ),
                    ],
                    if (loadError != null) ...[
                      const SizedBox(height: 10),
                      Text(
                        loadError!,
                        style: const TextStyle(
                          color: brandRed,
                          fontSize: 12,
                        ),
                      ),
                    ],
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: _KpiTile(
                            label: limitLabel,
                            value: _pkr(limitValue, compact: true),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: _KpiTile(
                            label: 'Used',
                            value: creditMeta.approved
                                ? _pkr(used, compact: true)
                                : '—',
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: _KpiTile(
                            label: 'Available',
                            value: creditMeta.approved
                                ? _pkr(available, compact: true)
                                : '—',
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: _KpiTile(
                            label: 'Status',
                            value: statusLabel,
                            valueWidget: Align(
                              alignment: Alignment.centerLeft,
                              child: StatusPill(statusLabel),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    if (creditMeta.status == 'PENDING') ...[
                      PrimaryButton(
                        label: 'Review and Approve Credit',
                        icon: Icons.verified_outlined,
                        onPressed: () => approveOrUpdate(pending: true),
                      ),
                      const SizedBox(height: 8),
                    ],
                    PrimaryButton(
                      label: creditMeta.status == 'NONE'
                          ? 'Set Credit Limit'
                          : 'Update Limit',
                      icon: Icons.tune_rounded,
                      onPressed: () => approveOrUpdate(
                        pending: creditMeta.status == 'PENDING',
                      ),
                    ),
                    if (creditMeta.approved) ...[
                      const SizedBox(height: 8),
                      OutlinedButton.icon(
                        onPressed: recordRepayment,
                        icon: const Icon(Icons.savings_outlined),
                        label: const Text('Record Repayment'),
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size.fromHeight(48),
                        ),
                      ),
                    ],
                    if (timeline.isNotEmpty) ...[
                      const SizedBox(height: 16),
                      const Text(
                        'Timeline',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 8),
                      SizedBox(
                        height: 160,
                        child: ListView(
                          children: [
                            for (final event in timeline)
                              ListTile(
                                contentPadding: EdgeInsets.zero,
                                dense: true,
                                title: Text(
                                  '${event['note'] ?? event['kind'] ?? event['action'] ?? 'Event'}',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                subtitle: Text(
                                  _format_when(
                                    event['created_at'] ?? event['at'],
                                  ),
                                  style: const TextStyle(fontSize: 11),
                                ),
                                trailing: Text(
                                  _pkr(
                                    event['amount_pkr'] ?? event['amount'],
                                    compact: true,
                                  ),
                                  style: const TextStyle(fontSize: 11),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _editProfile() async {
    if (_partner.api_type == 'INSTALLER' || _partner.is_distributor) {
      CxToast.error(
        context,
        title: 'Edit on portal',
        message:
            'Installer and distributor profiles are edited via onboarding sites on the portal.',
      );
      return;
    }
    final company = TextEditingController(text: _partner.company);
    final fullName = TextEditingController(text: _partner.full_name);
    final phone = TextEditingController(text: _partner.phone);
    final city = TextEditingController(text: _partner.city);
    final region = TextEditingController(text: _partner.region);
    final address = TextEditingController(text: _partner.address);
    final notes = TextEditingController(
      text: '${_partner.raw['notes'] ?? ''}',
    );
    var saving = false;

    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => StatefulBuilder(
        builder: (context, setSheet) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            8,
            20,
            MediaQuery.viewInsetsOf(context).bottom + 20,
          ),
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Edit partner',
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 14),
                AppField(label: 'Company name', controller: company),
                AppField(label: 'Full name', controller: fullName),
                AppField(
                  label: 'Phone',
                  controller: phone,
                  keyboardType: TextInputType.phone,
                ),
                AppField(label: 'City', controller: city),
                AppField(label: 'Region', controller: region),
                AppField(label: 'Address', controller: address, maxLines: 2),
                AppField(label: 'Notes', controller: notes, maxLines: 2),
                PrimaryButton(
                  label: saving ? 'Saving…' : 'Save changes',
                  icon: Icons.save_outlined,
                  enabled: !saving,
                  onPressed: () async {
                    if (company.text.trim().isEmpty &&
                        fullName.text.trim().isEmpty) {
                      CxToast.error(
                        context,
                        title: 'Check required fields',
                        message: 'Company or full name is required.',
                      );
                      return;
                    }
                    setSheet(() => saving = true);
                    try {
                      await widget.store.update_partner_profile(_partner.id, {
                        'company_name': company.text.trim(),
                        'full_name': fullName.text.trim(),
                        'phone': phone.text.trim(),
                        'city': city.text.trim(),
                        'region': region.text.trim(),
                        'address': address.text.trim(),
                        'notes': notes.text.trim(),
                        'channel_model': 'DIRECT',
                      });
                      if (context.mounted) Navigator.pop(context, true);
                    } on ApiException catch (e) {
                      if (context.mounted) {
                        CxToast.error(
                          context,
                          title: 'Update failed',
                          message: e.message,
                        );
                      }
                    } catch (e) {
                      if (context.mounted) {
                        CxToast.error(
                          context,
                          title: 'Update failed',
                          message: '$e',
                        );
                      }
                    } finally {
                      setSheet(() => saving = false);
                    }
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );

    for (final c in [company, fullName, phone, city, region, address, notes]) {
      c.dispose();
    }
    if (saved == true) await _load();
  }

  String _kyc_chip_label(Partner partner) {
    final meta = resolve_partner_kyc(partner.raw);
    return meta.approved ? 'KYC approved' : 'KYC not approved';
  }

  Future<void> _confirmToggleActive() async {
    final active = _partner.status.toLowerCase() == 'active';
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(active ? 'Deactivate partner?' : 'Activate partner?'),
        content: Text(
          active
              ? 'Deactivate ${_partner.name}? They will remain registered but marked inactive.'
              : 'Activate ${_partner.name}? They will be marked active again.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            style: FilledButton.styleFrom(
              backgroundColor: active ? brandRed : Cx.green,
            ),
            child: Text(active ? 'Deactivate' : 'Activate'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await widget.store.update_partner_profile(_partner.id, {
        'is_active': !active,
      });
      if (!mounted) return;
      await _load();
      if (!mounted) return;
      CxToast.success(
        context,
        title: active ? 'Partner deactivated' : 'Partner activated',
        message: active
            ? 'Partner is now inactive.'
            : 'Partner is now active.',
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      CxToast.error(
        context,
        title: 'Update failed',
        message: e.message,
      );
    } catch (e) {
      if (!mounted) return;
      CxToast.error(context, title: 'Update failed', message: '$e');
    }
  }
}

class _SkuAgg {
  _SkuAgg({
    required this.sku,
    required this.variant,
    required this.qty,
    required this.lastPrice,
  });
  final String sku;
  final String variant;
  int qty;
  double lastPrice;
}

class _Avatar extends StatelessWidget {
  const _Avatar({required this.partner, this.radius = 22});
  final Partner partner;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final initials = _initials(partner.name);
    return CircleAvatar(
      radius: radius,
      backgroundColor: brandRed.withValues(alpha: .12),
      foregroundColor: brandRed,
      child: Text(
        initials,
        style: TextStyle(
          fontWeight: FontWeight.w800,
          fontSize: radius * 0.55,
        ),
      ),
    );
  }

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((e) => e.isNotEmpty);
    if (parts.isEmpty) return 'P';
    if (parts.length == 1) return parts.first.substring(0, parts.first.length.clamp(0, 2)).toUpperCase();
    return '${parts.first[0]}${parts.elementAt(1)[0]}'.toUpperCase();
  }
}

class _TypeChip extends StatelessWidget {
  const _TypeChip(this.type);
  final String type;

  @override
  Widget build(BuildContext context) {
    final color = switch (type) {
      'Retailer' => const Color(0xFF0E7490),
      'Distributor' => const Color(0xFFC2410C),
      'Corporate' => const Color(0xFF4338CA),
      'Installer' => const Color(0xFFB45309),
      'End User' => const Color(0xFF7C3AED),
      _ => mutedInk,
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .10),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: .25)),
      ),
      child: Text(
        type,
        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: color),
      ),
    );
  }
}

class _KpiTile extends StatelessWidget {
  const _KpiTile({
    required this.label,
    required this.value,
    this.accent = false,
    this.valueWidget,
  });
  final String label;
  final String value;
  final bool accent;
  final Widget? valueWidget;

  @override
  Widget build(BuildContext context) => PartnerSurfaceCard(
    padding: 12,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: TextStyle(color: Cx.textMuted(context), fontSize: 11)),
        const SizedBox(height: 6),
        valueWidget ??
            Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontWeight: FontWeight.w800,
                fontSize: 15,
                color: accent ? brandRed : null,
              ),
            ),
      ],
    ),
  );
}

class _InfoLine extends StatelessWidget {
  const _InfoLine({
    required this.label,
    required this.value,
    this.mono = false,
  });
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
          width: 100,
          child: Text(label, style: TextStyle(color: Cx.textMuted(context), fontSize: 12)),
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

class _EmptyPanel extends StatelessWidget {
  const _EmptyPanel({
    required this.icon,
    required this.title,
    required this.detail,
  });
  final IconData icon;
  final String title;
  final String detail;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(28),
      child: PartnerSurfaceCard(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 36, color: Cx.textMuted(context)),
            const SizedBox(height: 10),
            Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            Text(
              detail,
              textAlign: TextAlign.center,
              style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
            ),
          ],
        ),
      ),
    ),
  );
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(message, textAlign: TextAlign.center),
          const SizedBox(height: 12),
          FilledButton(onPressed: onRetry, child: const Text('Retry')),
        ],
      ),
    ),
  );
}

class _FinanceKpiCard extends StatelessWidget {
  const _FinanceKpiCard({
    required this.label,
    required this.value,
    this.valueColor,
  });

  final String label;
  final String value;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    final edge = Cx.isDark(context) ? darkEdge : const Color(0xFFE6E8EE);
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
      decoration: BoxDecoration(
        color: Cx.isDark(context) ? darkPanel : Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: edge),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 11,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 15,
              letterSpacing: -0.2,
              color: valueColor ?? Cx.text(context),
            ),
          ),
        ],
      ),
    );
  }
}

class _FinanceSectionTab extends StatelessWidget {
  const _FinanceSectionTab({
    required this.label,
    required this.icon,
    required this.active,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final edge = Cx.isDark(context) ? darkEdge : const Color(0xFFE6E8EE);
    return Material(
      color: active
          ? brandRed.withValues(alpha: Cx.isDark(context) ? .18 : .10)
          : (Cx.isDark(context) ? darkPanel : Colors.white),
      borderRadius: BorderRadius.circular(10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(10),
            border: Border.all(
              color: active ? brandRed.withValues(alpha: .45) : edge,
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 15,
                color: active ? brandRed : Cx.textMuted(context),
              ),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: active ? brandRed : Cx.text(context),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FinanceMiniStat extends StatelessWidget {
  const _FinanceMiniStat({
    required this.label,
    required this.value,
    this.valueColor,
  });

  final String label;
  final String value;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 10,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.5,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 13,
              color: valueColor ?? Cx.text(context),
            ),
          ),
        ],
      );
}

class _InvoiceStatusBadge extends StatelessWidget {
  const _InvoiceStatusBadge(this.label);
  final String label;

  @override
  Widget build(BuildContext context) {
    final raw = label.trim().toUpperCase();
    late final Color fg;
    late final Color bg;
    late final Color border;
    switch (raw) {
      case 'PAID':
        fg = const Color(0xFF1B7A4A);
        bg = const Color(0xFFE6F5ED);
        border = const Color(0xFFA7D7BC);
      case 'ISSUED':
      case 'SENT':
        fg = const Color(0xFF1D4ED8);
        bg = const Color(0xFFE8F0FE);
        border = const Color(0xFFB6CFFF);
      case 'OVERDUE':
      case 'PARTIALLY PAID':
      case 'PARTIALLY_PAID':
        fg = const Color(0xFFB45309);
        bg = const Color(0xFFFFF3E0);
        border = const Color(0xFFF5C98A);
      case 'CANCELLED':
      case 'DRAFT':
        fg = mutedInk;
        bg = const Color(0xFFF1F3F6);
        border = const Color(0xFFD5DAE3);
      default:
        fg = const Color(0xFF1D4ED8);
        bg = const Color(0xFFE8F0FE);
        border = const Color(0xFFB6CFFF);
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(7),
        border: Border.all(color: border),
      ),
      child: Text(
        raw.isEmpty ? '—' : raw,
        style: TextStyle(
          color: fg,
          fontSize: 10,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.2,
        ),
      ),
    );
  }
}

class _InvoiceListRow extends StatelessWidget {
  const _InvoiceListRow({
    required this.invoice,
    required this.formatWhen,
    required this.formatMoney,
    required this.titleCase,
    required this.onTap,
  });

  final Map<String, dynamic> invoice;
  final String Function(dynamic) formatWhen;
  final String Function(dynamic, {bool compact}) formatMoney;
  final String Function(String) titleCase;
  final VoidCallback onTap;

  num? _asNum(dynamic value) {
    if (value is num) return value;
    return num.tryParse('$value');
  }

  @override
  Widget build(BuildContext context) {
    const paidGreen = Color(0xFF1B7A4A);
    const remainingAmber = Color(0xFFB45309);
    final muted = Cx.textMuted(context);
    final number =
        '${invoice['invoice_number'] ?? invoice['number'] ?? invoice['_id'] ?? 'Invoice'}';
    final orderNumber = '${invoice['order_number'] ?? ''}'.trim();
    final status = titleCase('${invoice['status'] ?? invoice['state'] ?? '—'}');
    final total = invoice['grand_total_pkr'] ??
        invoice['total_pkr'] ??
        invoice['amount_pkr'];
    final paid = invoice['amount_paid_pkr'] ?? invoice['paid_pkr'];
    final remainingRaw = invoice['outstanding_amount_pkr'] ??
        invoice['balance_due_pkr'] ??
        invoice['remaining_pkr'];
    final remaining = _asNum(remainingRaw) ??
        ((_asNum(total) ?? 0) - (_asNum(paid) ?? 0));
    final date = formatWhen(
      invoice['invoice_date'] ?? invoice['issued_at'] ?? invoice['created_at'],
    );
    final due = formatWhen(invoice['due_date']);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      number,
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 12.5,
                        fontFamily: 'monospace',
                        color: Cx.text(context),
                      ),
                    ),
                    if (orderNumber.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        'Order $orderNumber',
                        style: TextStyle(color: muted, fontSize: 10.5),
                      ),
                    ],
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Text(
                          date,
                          style: TextStyle(color: muted, fontSize: 11),
                        ),
                        Text(
                          '  ·  Due $due',
                          style: TextStyle(color: muted, fontSize: 11),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    _InvoiceStatusBadge(status),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: _FinanceMiniStat(
                            label: 'Total',
                            value: formatMoney(total),
                          ),
                        ),
                        Expanded(
                          child: _FinanceMiniStat(
                            label: 'Paid',
                            value: formatMoney(paid),
                            valueColor: paidGreen,
                          ),
                        ),
                        Expanded(
                          child: _FinanceMiniStat(
                            label: 'Remaining',
                            value: formatMoney(remaining),
                            valueColor:
                                remaining > 0 ? remainingAmber : paidGreen,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: Icon(
                  Icons.keyboard_arrow_down_rounded,
                  color: muted,
                  size: 20,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LedgerListRow extends StatelessWidget {
  const _LedgerListRow({
    required this.entry,
    required this.formatWhen,
    required this.formatMoney,
  });

  final Map<String, dynamic> entry;
  final String Function(dynamic) formatWhen;
  final String Function(dynamic, {bool compact}) formatMoney;

  @override
  Widget build(BuildContext context) {
    const paidGreen = Color(0xFF1B7A4A);
    final muted = Cx.textMuted(context);
    final type =
        '${entry['entry_type'] ?? entry['kind'] ?? entry['type'] ?? 'ENTRY'}'
            .trim()
            .toUpperCase();
    final isDebit = entry['is_debit'] == true ||
        type == 'INVOICE' ||
        type.contains('DEBIT');
    final amount = entry['amount_pkr'] ?? entry['amount'];
    final reference =
        '${entry['reference_number'] ?? entry['reference'] ?? entry['invoice_number'] ?? '—'}';
    final notes =
        '${entry['notes'] ?? entry['note'] ?? entry['description'] ?? ''}'
            .replaceAll('_', ' ')
            .trim();

    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  formatWhen(entry['created_at'] ?? entry['at'] ?? entry['date']),
                  style: TextStyle(color: muted, fontSize: 11),
                ),
              ),
              _LedgerTypeBadge(type),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            reference,
            style: const TextStyle(
              fontFamily: 'monospace',
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: brandRed,
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _FinanceMiniStat(
                  label: 'Debit',
                  value: isDebit ? formatMoney(amount) : '—',
                  valueColor: isDebit ? brandRed : paidGreen,
                ),
              ),
              Expanded(
                child: _FinanceMiniStat(
                  label: 'Credit',
                  value: !isDebit ? formatMoney(amount) : '—',
                  valueColor: paidGreen,
                ),
              ),
            ],
          ),
          if (notes.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              notes.toUpperCase(),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: muted,
                fontSize: 11,
                fontWeight: FontWeight.w600,
                letterSpacing: 0.2,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _LedgerTypeBadge extends StatelessWidget {
  const _LedgerTypeBadge(this.type);
  final String type;

  @override
  Widget build(BuildContext context) {
    final key = type.toUpperCase();
    late final Color fg;
    late final Color bg;
    late final Color border;
    switch (key) {
      case 'INVOICE':
        fg = const Color(0xFF1D4ED8);
        bg = const Color(0xFFE8F0FE);
        border = const Color(0xFFB6CFFF);
      case 'PAYMENT':
        fg = const Color(0xFF1B7A4A);
        bg = const Color(0xFFE6F5ED);
        border = const Color(0xFFA7D7BC);
      case 'PAYMENT_REVERSAL':
      case 'REVERSAL':
        fg = const Color(0xFFB45309);
        bg = const Color(0xFFFFF3E0);
        border = const Color(0xFFF5C98A);
      case 'REFUND':
        fg = const Color(0xFF6D28D9);
        bg = const Color(0xFFF3E8FF);
        border = const Color(0xFFD8B4FE);
      default:
        fg = mutedInk;
        bg = const Color(0xFFF1F3F6);
        border = const Color(0xFFD5DAE3);
    }
    final label = key.replaceAll('_', ' ').toLowerCase();
    final pretty = label.isEmpty
        ? 'entry'
        : '${label[0].toUpperCase()}${label.substring(1)}';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(7),
        border: Border.all(color: border),
      ),
      child: Text(
        pretty,
        style: TextStyle(
          color: fg,
          fontSize: 10,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

String _maskNtn(String value) {
  if (value.length < 6) return value.isEmpty ? '—' : value;
  return '${value.substring(0, 3)}-********-${value.substring(value.length - 1)}';
}

String _title(String value) {
  final cleaned = value.replaceAll('_', ' ').trim().toLowerCase();
  if (cleaned.isEmpty) return value;
  return cleaned
      .split(' ')
      .where((p) => p.isNotEmpty)
      .map((p) => '${p[0].toUpperCase()}${p.substring(1)}')
      .join(' ');
}
