import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'app_state.dart';
import 'common.dart';
import 'constants/battery_po_catalog.dart';
import 'constants/order_workflow.dart';
import 'models/api_response.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key, required this.store});
  final SalesStore store;

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  final _search = TextEditingController();
  String _state = 'All';
  String? _source;
  String? _retailer;

  static const _states = [
    'All',
    'Draft',
    'Submitted',
    'On Hold',
    'Approved',
    'Dispatched',
    'Delivered',
    'Closed',
  ];

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SafeArea(
    child: AnimatedBuilder(
      animation: widget.store,
      builder: (context, _) {
        final query = _search.text.trim().toLowerCase();
        final orders = widget.store.orders.where((order) {
          final matchesState = _state == 'All' || order.state == _state;
          final matchesSource = _source == null || order.source == _source;
          final matchesRetailer =
              _retailer == null || order.partnerName == _retailer;
          final matchesQuery =
              query.isEmpty ||
              '${order.id} ${order.partnerName}'.toLowerCase().contains(query);
          return matchesState &&
              matchesSource &&
              matchesRetailer &&
              matchesQuery;
        }).toList();
        return RefreshIndicator(
          color: brandRed,
          onRefresh: () => widget.store.refresh_orders(
            search: _search.text.trim(),
            state: _state,
            source: _source,
          ),
          child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 26),
          children: [
            PageTitle(
              title: 'Purchase orders',
              subtitle: 'Create and track retailer orders',
              action: IconButton(
                tooltip: 'New purchase order',
                onPressed: _createOrder,
                icon: const Icon(
                  Icons.add_shopping_cart_rounded,
                  color: brandRed,
                ),
              ),
            ),
            const SizedBox(height: 17),
            const LiveApiNotice(),
            const SizedBox(height: 17),
            PrimaryButton(
              label: 'New purchase order',
              icon: Icons.add_rounded,
              onPressed: _createOrder,
            ),
            const SizedBox(height: 17),
            SizedBox(
              height: 74,
              child: ListView(
                scrollDirection: Axis.horizontal,
                children: [
                  for (final state in const [
                    'Draft',
                    'Submitted',
                    'On Hold',
                    'Approved',
                    'Dispatched',
                    'Delivered',
                    'Closed',
                  ])
                    _StateCount(
                      label: state,
                      count: widget.store.orders
                          .where((o) => o.state == state)
                          .length,
                      onTap: () => setState(() => _state = state),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _search,
                    onChanged: (_) => setState(() {}),
                    decoration: InputDecoration(
                      hintText: 'Search order or retailer',
                      prefixIcon: const Icon(Icons.search_rounded),
                      filled: true,
                      fillColor: Theme.of(context).cardColor,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filledTonal(
                  tooltip: 'Order filters',
                  onPressed: _filters,
                  icon: const Icon(Icons.tune_rounded),
                ),
              ],
            ),
            const SizedBox(height: 12),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final state in _states)
                    Padding(
                      padding: const EdgeInsets.only(right: 7),
                      child: ChoiceChip(
                        label: Text(state),
                        selected: _state == state,
                        onSelected: (_) => setState(() => _state = state),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 13),
            if (orders.isEmpty)
              const _OrderEmpty()
            else
              for (final order in orders)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: _OrderCard(
                    order: order,
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => OrderDetailScreen(
                          store: widget.store,
                          order: order,
                        ),
                      ),
                    ),
                  ),
                ),
          ],
        ),
        );
      },
    ),
  );

  Future<void> _filters() async {
    final retailers = widget.store.partners
        .where((partner) => partner.type == 'Retailer')
        .map((partner) => partner.name)
        .toSet()
        .toList();
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (context) => StatefulBuilder(
        builder: (context, setSheetState) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(22, 4, 22, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Filter orders',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 16),
                DropdownButtonFormField<String?>(
                  initialValue: _retailer,
                  decoration: const InputDecoration(labelText: 'Retailer'),
                  items: [
                    const DropdownMenuItem(
                      value: null,
                      child: Text('All retailers'),
                    ),
                    ...retailers.map(
                      (name) =>
                          DropdownMenuItem(value: name, child: Text(name)),
                    ),
                  ],
                  onChanged: (value) => setSheetState(() => _retailer = value),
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
                const SizedBox(height: 16),
                Row(
                  children: [
                    TextButton(
                      onPressed: () => setSheetState(() {
                        _retailer = null;
                        _source = null;
                      }),
                      child: const Text('Clear'),
                    ),
                    const Spacer(),
                    FilledButton(
                      onPressed: () => Navigator.pop(context),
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
    if (mounted) setState(() {});
  }

  Future<void> _createOrder() async {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => CreateOrderScreen(store: widget.store)),
    );
  }
}

class _StateCount extends StatelessWidget {
  const _StateCount({
    required this.label,
    required this.count,
    required this.onTap,
  });
  final String label;
  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    borderRadius: BorderRadius.circular(14),
    onTap: onTap,
    child: Container(
      width: 104,
      margin: const EdgeInsets.only(right: 8),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: Theme.of(context).dividerColor.withValues(alpha: .5),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            '$count',
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
          ),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(color: mutedInk, fontSize: 10),
          ),
        ],
      ),
    ),
  );
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order, required this.onTap});
  final SalesOrder order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    padding: 15,
    child: InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap,
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  order.id,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontFamily: 'monospace',
                  ),
                ),
              ),
              StatusPill(order.state),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              const Icon(Icons.storefront_outlined, size: 17, color: mutedInk),
              const SizedBox(width: 7),
              Expanded(
                child: Text(
                  order.partnerName,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
              ),
              Text(
                money(order.total),
                style: const TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 12,
                ),
              ),
            ],
          ),
          const SizedBox(height: 7),
          Row(
            children: [
              Text(
                '${shortDate(order.date)} · ${order.date.hour.toString().padLeft(2, '0')}:${order.date.minute.toString().padLeft(2, '0')}',
                style: const TextStyle(color: mutedInk, fontSize: 11),
              ),
              const SizedBox(width: 8),
              Text(
                '· ${order.source}',
                style: const TextStyle(color: mutedInk, fontSize: 11),
              ),
              const Spacer(),
              Text(
                '${order.lines.length} line${order.lines.length == 1 ? '' : 's'}',
                style: const TextStyle(color: mutedInk, fontSize: 11),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

class CreateOrderScreen extends StatefulWidget {
  const CreateOrderScreen({super.key, required this.store});
  final SalesStore store;

  @override
  State<CreateOrderScreen> createState() => _CreateOrderScreenState();
}

class _CreateOrderScreenState extends State<CreateOrderScreen> {
  final _formKey = GlobalKey<FormState>();
  final _notes = TextEditingController();
  final _partnerField = TextEditingController();
  final List<_OrderLineInput> _lines = [_OrderLineInput()];
  Partner? _partner;
  String _orderType = 'Standard Order';
  bool _loading_partners = false;
  /// Same source as web PartnerSelect — live API results, not a truncated store page.
  List<Partner> _order_partners = [];

  @override
  void initState() {
    super.initState();
    _load_order_retailers();
  }

  /// Mirrors sales portal `searchRetailers` / `defaultOptions` load.
  Future<void> _load_order_retailers({String search = ''}) async {
    if (_loading_partners) return;
    setState(() => _loading_partners = true);
    try {
      final items = await widget.store.search_order_retailers(search: search);
      if (!mounted) return;
      setState(() => _order_partners = items);
    } catch (_) {
      if (!mounted) return;
      // Keep prior list if a search refresh fails.
      if (_order_partners.isEmpty) {
        setState(() => _order_partners = []);
      }
    } finally {
      if (mounted) setState(() => _loading_partners = false);
    }
  }

  @override
  void dispose() {
    _notes.dispose();
    _partnerField.dispose();
    for (final line in _lines) {
      line.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final partners = _order_partners;
    return Scaffold(
      appBar: AppBar(title: const Text('New purchase order')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
          children: [
            const LiveApiNotice(),
            const SizedBox(height: 18),
            const Text(
              'Order details',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 19),
            ),
            const SizedBox(height: 15),
            if (_loading_partners)
              const Padding(
                padding: EdgeInsets.only(bottom: 12),
                child: LinearProgressIndicator(color: brandRed, minHeight: 2),
              ),
            AppField(
              label: 'Retailer *',
              controller: _partnerField,
              readOnly: true,
              hint: partners.isEmpty
                  ? (_loading_partners
                      ? 'Loading retailers…'
                      : 'Tap to load / select retailer')
                  : 'Tap to select retailer',
              suffix: const Icon(Icons.arrow_drop_down),
              onTap: _on_retailer_field_tap,
              validator: (_) =>
                  _partner == null ? 'Retailer is required' : null,
            ),
            DropdownButtonFormField<String>(
              key: ValueKey(_orderType),
              initialValue: _orderType,
              decoration: const InputDecoration(labelText: 'Order type'),
              items: const [
                DropdownMenuItem(
                  value: 'Standard Order',
                  child: Text('Standard Order'),
                ),
                DropdownMenuItem(
                  value: 'Urgent Order',
                  child: Text('Urgent Order'),
                ),
              ],
              onChanged: (value) => setState(() => _orderType = value!),
            ),
            const SizedBox(height: 15),
            AppField(
              label: 'Notes (optional)',
              controller: _notes,
              maxLines: 3,
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                const Expanded(
                  child: Text(
                    'Battery line items *',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
                  ),
                ),
                TextButton.icon(
                  onPressed: () =>
                      setState(() => _lines.add(_OrderLineInput())),
                  icon: const Icon(Icons.add_rounded),
                  label: const Text('Add line'),
                ),
              ],
            ),
            for (var index = 0; index < _lines.length; index++)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: _LineItemCard(
                  index: index,
                  input: _lines[index],
                  canRemove: _lines.length > 1,
                  onRemove: () => setState(() {
                    _lines.removeAt(index).dispose();
                  }),
                  onChanged: () => setState(() {}),
                ),
              ),
            const SizedBox(height: 14),
            SurfaceCard(
              child: Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Estimated total',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                  Text(
                    money(_total),
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 17,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            const _OrderNote(
              text:
                  'After you create this order it stays Draft. Open it to submit or cancel. Allocation and dispatch stay on the sales portal.',
            ),
            const SizedBox(height: 18),
            PrimaryButton(
              label: 'Create order',
              icon: Icons.save_outlined,
              onPressed: _create,
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _on_retailer_field_tap() async {
    if (_order_partners.isEmpty && !_loading_partners) {
      await _load_order_retailers();
    }
    if (!mounted) return;
    await _pick_partner();
  }

  /// Live API search like web AsyncSelect `loadOptions` / `searchRetailers`.
  Future<void> _pick_partner() async {
    final selected = await showModalBottomSheet<Partner>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) {
        var query = '';
        var results = List<Partner>.from(_order_partners);
        var searching = false;
        Timer? debounce;
        final height = MediaQuery.of(context).size.height * 0.75;
        return StatefulBuilder(
          builder: (context, setSheetState) {
            Future<void> run_search(String value) async {
              setSheetState(() => searching = true);
              try {
                final items = await widget.store.search_order_retailers(
                  search: value,
                );
                if (!context.mounted) return;
                setSheetState(() {
                  results = items;
                  searching = false;
                });
              } catch (_) {
                if (!context.mounted) return;
                setSheetState(() => searching = false);
              }
            }

            return SizedBox(
              height: height,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Padding(
                    padding: EdgeInsets.fromLTRB(20, 4, 20, 8),
                    child: Text(
                      'Select retailer',
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 18,
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                    child: TextField(
                      autofocus: true,
                      decoration: InputDecoration(
                        hintText: 'Search by name, email, or company…',
                        prefixIcon: const Icon(Icons.search),
                        suffixIcon: searching
                            ? const Padding(
                                padding: EdgeInsets.all(12),
                                child: SizedBox(
                                  width: 18,
                                  height: 18,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: brandRed,
                                  ),
                                ),
                              )
                            : null,
                        isDense: true,
                      ),
                      onChanged: (value) {
                        query = value;
                        debounce?.cancel();
                        debounce = Timer(
                          const Duration(milliseconds: 320),
                          () => run_search(value),
                        );
                      },
                    ),
                  ),
                  if (_loading_partners && results.isEmpty)
                    const LinearProgressIndicator(
                      color: brandRed,
                      minHeight: 2,
                    ),
                  Expanded(
                    child: results.isEmpty
                        ? Center(
                            child: Text(
                              searching || _loading_partners
                                  ? 'Searching…'
                                  : (query.trim().isEmpty
                                      ? 'No active retailers found'
                                      : 'No matches for "$query"'),
                            ),
                          )
                        : ListView.separated(
                            itemCount: results.length,
                            separatorBuilder: (_, _) =>
                                const Divider(height: 1),
                            itemBuilder: (context, index) {
                              final partner = results[index];
                              final isSelected = partner.id == _partner?.id;
                              final detail = [
                                if (partner.email.isNotEmpty) partner.email,
                                if (partner.phone.isNotEmpty) partner.phone,
                                if (partner.city.isNotEmpty) partner.city,
                              ].join(' · ');
                              return ListTile(
                                leading: CircleAvatar(
                                  backgroundColor:
                                      brandRed.withValues(alpha: .12),
                                  child: Text(
                                    partner.name.isEmpty
                                        ? '?'
                                        : partner.name[0].toUpperCase(),
                                    style: const TextStyle(
                                      color: brandRed,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                                title: Text(
                                  partner.name,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                subtitle: Text(
                                  detail.isEmpty
                                      ? partner.type
                                      : '$detail · ${partner.type}',
                                ),
                                trailing: isSelected
                                    ? const Icon(
                                        Icons.check_circle,
                                        color: brandRed,
                                      )
                                    : null,
                                onTap: () =>
                                    Navigator.pop(context, partner),
                              );
                            },
                          ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
    if (selected != null && mounted) {
      setState(() {
        _partner = selected;
        _partnerField.text = selected.name;
        if (!_order_partners.any((p) => p.id == selected.id)) {
          _order_partners = [selected, ..._order_partners];
        }
      });
    }
  }

  double get _total => _lines.fold(0, (sum, line) => sum + line.total);

  Future<void> _create() async {
    final validLines = _lines.every((line) => line.quantity > 0);
    if (!_formKey.currentState!.validate()) return;
    if (!validLines) {
      _message('Each line needs a quantity greater than zero.');
      return;
    }
    try {
      final order = await widget.store.create_purchase_order(
        partner_id: _partner!.id,
        notes: _notes.text.trim(),
        lines: _lines
            .map(
              (line) => to_po_line_payload(
                variant_key: line.variant_key,
                quantity: line.quantity,
              ),
            )
            .toList(),
      );
      if (!mounted) return;
      _message('Order ${order.id} created on portal.');
      Navigator.pop(context);
    } on ApiException catch (error) {
      _message(error.message);
    } catch (error) {
      _message('$error');
    }
  }

  void _message(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }
}

class _OrderLineInput {
  String variant = '5 kW';
  final quantityController = TextEditingController(text: '1');
  final priceController = TextEditingController(text: '450000');

  int get quantity => int.tryParse(quantityController.text) ?? 0;
  double get price =>
      double.tryParse(priceController.text.replaceAll(',', '')) ?? 0;
  double get total => quantity * price;
  String get variant_key => switch (variant) {
    '5 kW' => '5KW',
    '7 kW' => '7KW',
    _ => '14KW',
  };
  String get sku => switch (variant) {
    '5 kW' => 'CX-BATT-5KW',
    '7 kW' => 'CX-BATT-7KW',
    _ => 'CX-BATT-14KW',
  };

  OrderLine toOrderLine() =>
      OrderLine(sku: sku, variant: variant, quantity: quantity, price: price);

  void apply_variant_defaults() {
    final match = battery_po_variants.where((v) => v.label == variant);
    if (match.isEmpty) return;
    priceController.text = match.first.default_unit_price_pkr
        .toStringAsFixed(0);
  }

  void dispose() {
    quantityController.dispose();
    priceController.dispose();
  }
}

class _LineItemCard extends StatelessWidget {
  const _LineItemCard({
    required this.index,
    required this.input,
    required this.canRemove,
    required this.onRemove,
    required this.onChanged,
  });
  final int index;
  final _OrderLineInput input;
  final bool canRemove;
  final VoidCallback onRemove;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    padding: 14,
    child: Column(
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'Battery ${index + 1}',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
            if (canRemove)
              IconButton(
                tooltip: 'Remove line',
                onPressed: onRemove,
                icon: const Icon(Icons.delete_outline_rounded, color: brandRed),
              ),
          ],
        ),
        DropdownButtonFormField<String>(
          key: ValueKey('variant-${input.variant}-$index'),
          initialValue: input.variant,
          decoration: const InputDecoration(labelText: 'Battery variant *'),
          items: const [
            DropdownMenuItem(value: '5 kW', child: Text('ChargeX 5 kW')),
            DropdownMenuItem(value: '7 kW', child: Text('ChargeX 7 kW')),
            DropdownMenuItem(value: '14 kW', child: Text('ChargeX 14 kW')),
          ],
          onChanged: (value) {
            input.variant = value!;
            input.apply_variant_defaults();
            onChanged();
          },
        ),
        const SizedBox(height: 9),
        Row(
          children: [
            Expanded(
              child: Text(
                'SKU  ${input.sku}',
                style: const TextStyle(
                  color: mutedInk,
                  fontSize: 11,
                  fontFamily: 'monospace',
                ),
              ),
            ),
            const Text(
              'UOM  PCS',
              style: TextStyle(color: mutedInk, fontSize: 11),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextFormField(
                controller: input.quantityController,
                keyboardType: TextInputType.number,
                onChanged: (_) => onChanged(),
                validator: (value) =>
                    (int.tryParse(value ?? '') ?? 0) <= 0 ? 'Enter qty' : null,
                decoration: const InputDecoration(
                  labelText: 'Qty',
                  suffixText: 'PCS',
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextFormField(
                controller: input.priceController,
                keyboardType: TextInputType.number,
                onChanged: (_) => onChanged(),
                validator: (value) => (double.tryParse(value ?? '') ?? 0) <= 0
                    ? 'Enter price'
                    : null,
                decoration: const InputDecoration(
                  labelText: 'Price',
                  prefixText: 'PKR ',
                ),
              ),
            ),
          ],
        ),
      ],
    ),
  );
}

class OrderDetailScreen extends StatefulWidget {
  const OrderDetailScreen({
    super.key,
    required this.store,
    required this.order,
  });
  final SalesStore store;
  final SalesOrder order;

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  late SalesOrder _order;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _order = widget.order;
  }

  @override
  Widget build(BuildContext context) {
    final next_states = approval_next_states(_order.api_state);
    return Scaffold(
      appBar: AppBar(title: const Text('Order details')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const LiveApiNotice(),
          const SizedBox(height: 18),
          SurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        _order.id,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ),
                    StatusPill(_order.state),
                  ],
                ),
                const Divider(height: 26),
                _DetailLine(label: 'Retailer', value: _order.partnerName),
                _DetailLine(
                  label: 'Created',
                  value:
                      '${shortDate(_order.date)} · ${_order.date.hour.toString().padLeft(2, '0')}:${_order.date.minute.toString().padLeft(2, '0')}',
                ),
                _DetailLine(label: 'Source', value: _order.source),
                _DetailLine(label: 'Order type', value: 'Standard Order'),
              ],
            ),
          ),
          const SizedBox(height: 17),
          const SectionHeading('Line items'),
          const SizedBox(height: 8),
          for (final line in _order.lines)
            Padding(
              padding: const EdgeInsets.only(bottom: 9),
              child: SurfaceCard(
                child: Column(
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'ChargeX ${line.variant}',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                        ),
                        Text(
                          money(line.total),
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                      ],
                    ),
                    const SizedBox(height: 7),
                    _DetailLine(label: 'SKU', value: line.sku),
                    _DetailLine(label: 'Quantity', value: '${line.quantity} PCS'),
                    _DetailLine(label: 'Unit price', value: money(line.price)),
                  ],
                ),
              ),
            ),
          if (_order.notes.isNotEmpty) ...[
            const SizedBox(height: 8),
            SurfaceCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Notes',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 6),
                  Text(_order.notes, style: const TextStyle(color: mutedInk)),
                ],
              ),
            ),
          ],
          const SizedBox(height: 16),
          SurfaceCard(
            child: Row(
              children: [
                const Expanded(
                  child: Text(
                    'Order total',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
                Text(
                  money(_order.total),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 18,
                  ),
                ),
              ],
            ),
          ),
          if (next_states.isNotEmpty) ...[
            const SizedBox(height: 16),
            const SectionHeading('Approval'),
            const SizedBox(height: 6),
            const Text(
              'Submit for review, approve, hold, or cancel. After approval, allocation and dispatch stay on the sales portal.',
              style: TextStyle(color: mutedInk, fontSize: 12, height: 1.35),
            ),
            const SizedBox(height: 12),
            for (final state in next_states) ...[
              _TransitionButton(
                label: order_transition_label(state),
                api_state: state,
                busy: _busy,
                onPressed: () => _confirmTransition(state),
              ),
              const SizedBox(height: 8),
            ],
          ] else if (is_fulfillment_phase(_order.api_state)) ...[
            const SizedBox(height: 16),
            const _OrderNote(
              text:
                  'This order is past approval. Stock allocation, scanning, dispatch, and delivery are managed on the sales portal Deliveries screen.',
            ),
          ],
        ],
      ),
    );
  }

  Future<void> _confirmTransition(String new_state) async {
    if (_busy) return;
    final label = order_transition_label(new_state);
    final cancelling = new_state == 'CANCELLED';
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(cancelling ? 'Cancel this order?' : 'Change status to $label?'),
        content: Text(
          cancelling
              ? '${_order.id} will be cancelled on the sales portal.'
              : '${_order.id} will move to $label on the sales portal.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Back'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            style: FilledButton.styleFrom(
              backgroundColor: cancelling ? brandRed : null,
            ),
            child: Text(cancelling ? 'Cancel order' : label),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _busy = true);
    try {
      final updated = await widget.store.transition_order_state(
        _order,
        new_state: new_state,
        notes: cancelling ? 'Cancelled from mobile' : null,
      );
      if (!mounted) return;
      setState(() => _order = updated);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${_order.id} is now ${updated.state}.')),
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(error.message)),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }
}

class _TransitionButton extends StatelessWidget {
  const _TransitionButton({
    required this.label,
    required this.api_state,
    required this.busy,
    required this.onPressed,
  });

  final String label;
  final String api_state;
  final bool busy;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final cancelling = api_state == 'CANCELLED';
    final child = busy
        ? const SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(strokeWidth: 2),
          )
        : Text(label);
    if (cancelling) {
      return OutlinedButton.icon(
        onPressed: busy ? null : onPressed,
        icon: const Icon(Icons.close_rounded),
        label: child,
        style: OutlinedButton.styleFrom(
          foregroundColor: brandRed,
          minimumSize: const Size.fromHeight(48),
        ),
      );
    }
    return FilledButton(
      onPressed: busy ? null : onPressed,
      style: FilledButton.styleFrom(
        backgroundColor: api_state == 'ON_HOLD'
            ? const Color(0xFFB7791F)
            : brandRed,
        minimumSize: const Size.fromHeight(48),
      ),
      child: child,
    );
  }
}

class _DetailLine extends StatelessWidget {
  const _DetailLine({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 5),
    child: Row(
      children: [
        SizedBox(
          width: 93,
          child: Text(
            label,
            style: const TextStyle(color: mutedInk, fontSize: 12),
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
          ),
        ),
      ],
    ),
  );
}

class _OrderNote extends StatelessWidget {
  const _OrderNote({required this.text});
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

class _OrderEmpty extends StatelessWidget {
  const _OrderEmpty();

  @override
  Widget build(BuildContext context) => const SurfaceCard(
    child: Column(
      children: [
        Icon(Icons.receipt_long_outlined, size: 34, color: mutedInk),
        SizedBox(height: 10),
        Text('No orders found', style: TextStyle(fontWeight: FontWeight.w800)),
        SizedBox(height: 4),
        Text(
          'Change the filters or create a purchase order.',
          style: TextStyle(color: mutedInk, fontSize: 12),
        ),
      ],
    ),
  );
}
