import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../constants/prospect_workflow.dart';
import '../../models/api_response.dart';
import '../../models/prospect.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import 'lead_detail_screen.dart';
import 'lead_form_screen.dart';
import 'lead_shared_widgets.dart';

/// Leads Management — list / search / filter / CRUD entry (web Prospects).
class LeadsScreen extends StatefulWidget {
  const LeadsScreen({super.key, required this.store});

  final SalesStore store;

  @override
  State<LeadsScreen> createState() => _LeadsScreenState();
}

class _LeadsScreenState extends State<LeadsScreen> {
  static const _chipAccent = Color(0xFF4A6FA5);

  final _search = TextEditingController();
  final _city = TextEditingController();
  Timer? _debounce;

  /// Empty string = All statuses (chip selected).
  String _status = '';
  String? _prospect_type;
  String? _follow_up;

  int _page = 1;
  final int _page_size = 20;
  int _total = 0;
  int _total_pages = 1;

  List<Prospect> _items = const [];
  bool _loading = false;
  bool _initial_load = true;
  String? _error;

  static const _status_chips = <String>[
    '',
    ...prospect_pipeline_statuses,
    ...prospect_side_outcomes,
  ];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _reload());
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    _city.dispose();
    super.dispose();
  }

  int get _advanced_filter_count {
    var n = 0;
    if (_prospect_type != null && _prospect_type!.isNotEmpty) n++;
    if (_city.text.trim().isNotEmpty) n++;
    if (_follow_up != null && _follow_up!.isNotEmpty) n++;
    return n;
  }

  bool get _has_any_filter =>
      _search.text.trim().isNotEmpty ||
      _status.isNotEmpty ||
      _advanced_filter_count > 0;

  int _reload_token = 0;

  Future<void> _reload({bool reset_page = false}) async {
    if (reset_page) _page = 1;
    final token = ++_reload_token;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final result = await widget.store.fetch_prospects(
        page: _page,
        page_size: _page_size,
        search: _search.text.trim().isEmpty ? null : _search.text.trim(),
        status: _status.isEmpty ? null : _status,
        prospect_type: _prospect_type,
        city: _city.text.trim().isEmpty ? null : _city.text.trim(),
        follow_up: _follow_up,
      );
      if (!mounted || token != _reload_token) return;
      setState(() {
        _items = result.items;
        _total = result.total;
        _total_pages = result.total_pages;
        _initial_load = false;
      });
    } catch (error) {
      if (!mounted || token != _reload_token) return;
      setState(() {
        _error = error is ApiException
            ? error.message
            : 'Could not load leads.';
        _initial_load = false;
      });
    } finally {
      if (mounted && token == _reload_token) {
        setState(() => _loading = false);
      }
    }
  }

  void _on_search_changed(String _) {
    setState(() {});
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 320), () {
      _reload(reset_page: true);
    });
  }

  void _select_status(String status) {
    if (_status == status) return;
    setState(() => _status = status);
    _reload(reset_page: true);
  }

  void _clear_all_filters() {
    _debounce?.cancel();
    _search.clear();
    _city.clear();
    setState(() {
      _status = '';
      _prospect_type = null;
      _follow_up = null;
    });
    _reload(reset_page: true);
  }

  Future<void> _open_create() async {
    final created = await Navigator.of(context).push<Prospect>(
      MaterialPageRoute(
        builder: (_) => LeadFormScreen(store: widget.store),
      ),
    );
    if (created != null && mounted) {
      await _reload(reset_page: true);
    }
  }

  Future<void> _open_detail(Prospect row) async {
    final deleted = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => LeadDetailScreen(
          store: widget.store,
          prospectId: row.id,
          initial: row,
        ),
      ),
    );
    if (!mounted) return;
    await _reload(reset_page: deleted == true);
  }

  Future<void> _goto_page(int page) async {
    if (page < 1 || page > _total_pages || page == _page) return;
    setState(() => _page = page);
    await _reload();
  }

  Future<void> _open_filters() async {
    var draft_type = _prospect_type;
    var draft_follow = _follow_up;
    final draft_city = TextEditingController(text: _city.text);

    final applied = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setSheet) {
            final bottom = MediaQuery.viewInsetsOf(context).bottom;
            return SafeArea(
              child: Padding(
                padding: EdgeInsets.fromLTRB(22, 4, 22, 20 + bottom),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Filter leads',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Narrow by type, city, or follow-up window.',
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(height: 16),
                    CxSelectField<String?>(
                      label: 'Lead type',
                      hint: 'All types',
                      value: draft_type,
                      items: [
                        const CxSelectOption(
                          value: null,
                          label: 'All types',
                          icon: Icons.category_outlined,
                        ),
                        for (final opt in prospect_type_options)
                          CxSelectOption(
                            value: opt.value,
                            label: opt.label,
                          ),
                      ],
                      onChanged: (v) => setSheet(() => draft_type = v),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: draft_city,
                      textCapitalization: TextCapitalization.words,
                      decoration: Cx.fieldDecoration(
                        context,
                        label: 'City',
                        hint: 'e.g. Lahore',
                      ).copyWith(
                        prefixIcon: Icon(
                          Icons.location_city_outlined,
                          size: 20,
                          color: Cx.textMuted(context),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    CxSelectField<String?>(
                      label: 'Follow-up',
                      hint: 'All follow-ups',
                      value: draft_follow,
                      items: [
                        const CxSelectOption(
                          value: null,
                          label: 'All follow-ups',
                          icon: Icons.event_outlined,
                        ),
                        for (final opt in prospect_follow_up_options)
                          CxSelectOption(
                            value: opt.value,
                            label: opt.label,
                            icon: Icons.schedule_rounded,
                          ),
                      ],
                      onChanged: (v) => setSheet(() => draft_follow = v),
                    ),
                    const SizedBox(height: 18),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () {
                              draft_city.clear();
                              setSheet(() {
                                draft_type = null;
                                draft_follow = null;
                              });
                            },
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size.fromHeight(44),
                              shape: RoundedRectangleBorder(
                                borderRadius: Cx.brMd,
                              ),
                            ),
                            child: const Text(
                              'Reset',
                              style: TextStyle(fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          flex: 2,
                          child: FilledButton(
                            onPressed: () => Navigator.pop(context, true),
                            style: FilledButton.styleFrom(
                              backgroundColor: brandRed,
                              foregroundColor: Colors.white,
                              minimumSize: const Size.fromHeight(44),
                              shape: RoundedRectangleBorder(
                                borderRadius: Cx.brMd,
                              ),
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
            );
          },
        );
      },
    );

    final city_text = draft_city.text;
    draft_city.dispose();
    if (applied != true || !mounted) return;

    setState(() {
      _prospect_type = draft_type;
      _follow_up = draft_follow;
      _city.text = city_text.trim();
    });
    await _reload(reset_page: true);
  }

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);

    return Scaffold(
      backgroundColor: Cx.page(context),
      appBar: AppBar(
        title: const Text('Leads'),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: _loading ? null : () => _reload(),
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      body: SoftPageBackground(
        child: RefreshIndicator(
          color: brandRed,
          onRefresh: () => _reload(),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              PageTitle(
                title: 'Leads Management',
                subtitle: 'Search, filter, and track follow-ups',
                action: _CountBadge(count: _total),
              ),
              const SizedBox(height: 14),
              PrimaryButton(
                label: 'New lead',
                icon: Icons.person_add_alt_1_rounded,
                onPressed: _open_create,
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _search,
                      onChanged: _on_search_changed,
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                        color: Cx.text(context),
                      ),
                      decoration: Cx.fieldDecoration(
                        context,
                        hint: 'Search name, contact, phone, email…',
                      ).copyWith(
                        prefixIcon: Icon(
                          Icons.search_rounded,
                          color: Cx.textMuted(context),
                          size: 22,
                        ),
                        suffixIcon: _search.text.isEmpty
                            ? null
                            : IconButton(
                                tooltip: 'Clear search',
                                onPressed: () {
                                  _search.clear();
                                  _on_search_changed('');
                                },
                                icon: Icon(
                                  Icons.close_rounded,
                                  size: 18,
                                  color: Cx.textMuted(context),
                                ),
                              ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  _FilterButton(
                    activeCount: _advanced_filter_count,
                    onTap: _open_filters,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 38,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: _status_chips.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 8),
                  itemBuilder: (context, index) {
                    final key = _status_chips[index];
                    final selected = _status == key;
                    return FilterChip(
                      label: Text(
                        key.isEmpty ? 'All' : prospect_status_label(key),
                      ),
                      selected: selected,
                      showCheckmark: false,
                      selectedColor: _chipAccent.withValues(
                        alpha: dark ? .28 : .14,
                      ),
                      backgroundColor:
                          dark ? darkPanelElevated : Colors.white,
                      labelStyle: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 12,
                        color: selected
                            ? (dark
                                ? const Color(0xFF9BB7E8)
                                : const Color(0xFF2F4F7A))
                            : Cx.textMuted(context),
                      ),
                      side: BorderSide(
                        color: selected
                            ? _chipAccent.withValues(alpha: .45)
                            : (dark ? darkEdge : const Color(0xFFE6E9EF)),
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(20),
                      ),
                      onSelected: (_) => _select_status(key),
                    );
                  },
                ),
              ),
              if (_advanced_filter_count > 0) ...[
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    if (_prospect_type != null && _prospect_type!.isNotEmpty)
                      _ActiveFilterChip(
                        label: prospect_type_label(_prospect_type),
                        onClear: () {
                          setState(() => _prospect_type = null);
                          _reload(reset_page: true);
                        },
                      ),
                    if (_city.text.trim().isNotEmpty)
                      _ActiveFilterChip(
                        label: _city.text.trim(),
                        onClear: () {
                          _city.clear();
                          setState(() {});
                          _reload(reset_page: true);
                        },
                      ),
                    if (_follow_up != null && _follow_up!.isNotEmpty)
                      _ActiveFilterChip(
                        label: prospect_follow_up_options
                            .firstWhere(
                              (o) => o.value == _follow_up,
                              orElse: () => (
                                value: _follow_up!,
                                label: _follow_up!,
                              ),
                            )
                            .label,
                        onClear: () {
                          setState(() => _follow_up = null);
                          _reload(reset_page: true);
                        },
                      ),
                    TextButton(
                      onPressed: _clear_all_filters,
                      style: TextButton.styleFrom(
                        foregroundColor: brandRed,
                        visualDensity: VisualDensity.compact,
                      ),
                      child: const Text(
                        'Clear all',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
              if (_loading) ...[
                const SizedBox(height: 10),
                const LinearProgressIndicator(
                  color: brandRed,
                  minHeight: 2,
                ),
              ],
              const SizedBox(height: 12),
              if (_error != null)
                _ErrorCard(
                  message: _error!,
                  onRetry: () => _reload(),
                )
              else if (_initial_load && _items.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 56),
                  child: Center(
                    child: CircularProgressIndicator(color: brandRed),
                  ),
                )
              else if (_items.isEmpty)
                _EmptyState(
                  filtered: _has_any_filter,
                  onClear: _has_any_filter ? _clear_all_filters : null,
                  onCreate: _open_create,
                )
              else ...[
                Row(
                  children: [
                    Text(
                      _page > 1 || _total_pages > 1
                          ? 'Showing ${_items.length} of $_total'
                          : '$_total ${_total == 1 ? 'lead' : 'leads'}',
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                for (final row in _items) ...[
                  _LeadCard(
                    lead: row,
                    onTap: () => _open_detail(row),
                  ),
                  const SizedBox(height: 10),
                ],
                if (_total_pages > 1) ...[
                  const SizedBox(height: 4),
                  _PaginationBar(
                    page: _page,
                    totalPages: _total_pages,
                    total: _total,
                    busy: _loading,
                    onPrev: () => _goto_page(_page - 1),
                    onNext: () => _goto_page(_page + 1),
                  ),
                ],
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _CountBadge extends StatelessWidget {
  const _CountBadge({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    return Container(
      margin: const EdgeInsets.only(top: 4),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: dark ? darkPanelElevated : const Color(0xFFF3F5F8),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: dark ? darkEdge : const Color(0xFFE6E9EF),
        ),
      ),
      child: Text(
        '$count',
        style: TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w800,
          fontFamily: 'monospace',
          color: Cx.text(context),
        ),
      ),
    );
  }
}

class _FilterButton extends StatelessWidget {
  const _FilterButton({
    required this.activeCount,
    required this.onTap,
  });

  final int activeCount;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final active = activeCount > 0;
    return Material(
      color: active
          ? brandRed.withValues(alpha: dark ? .22 : .10)
          : (dark ? darkPanelElevated : const Color(0xFFF1F3F7)),
      borderRadius: Cx.brMd,
      child: InkWell(
        onTap: onTap,
        borderRadius: Cx.brMd,
        child: Container(
          width: 48,
          height: 48,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: Cx.brMd,
            border: Border.all(
              color: active
                  ? brandRed.withValues(alpha: .45)
                  : (dark ? darkEdge : const Color(0xFFE6E9EF)),
            ),
          ),
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Icon(
                Icons.tune_rounded,
                color: active
                    ? brandRed
                    : (dark ? darkMuted : const Color(0xFF5B6574)),
                size: 22,
              ),
              if (active)
                Positioned(
                  right: -6,
                  top: -6,
                  child: Container(
                    width: 16,
                    height: 16,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(
                      color: brandRed,
                      shape: BoxShape.circle,
                    ),
                    child: Text(
                      '$activeCount',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                      ),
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

class _ActiveFilterChip extends StatelessWidget {
  const _ActiveFilterChip({
    required this.label,
    required this.onClear,
  });

  final String label;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    return InputChip(
      label: Text(label),
      onDeleted: onClear,
      deleteIconColor: Cx.textMuted(context),
      labelStyle: TextStyle(
        fontSize: 12,
        fontWeight: FontWeight.w600,
        color: Cx.text(context),
      ),
      backgroundColor: Cx.isDark(context)
          ? darkPanelElevated
          : const Color(0xFFF3F5F8),
      side: BorderSide(
        color: Cx.isDark(context) ? darkEdge : const Color(0xFFE6E9EF),
      ),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
      ),
      visualDensity: VisualDensity.compact,
      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
    );
  }
}

class _LeadCard extends StatelessWidget {
  const _LeadCard({required this.lead, required this.onTap});

  final Prospect lead;
  final VoidCallback onTap;

  bool get _follow_up_overdue {
    final due = lead.next_follow_up_at;
    if (due == null) return false;
    final today = DateTime.now();
    final dueDay = DateTime(due.year, due.month, due.day);
    final todayDay = DateTime(today.year, today.month, today.day);
    return dueDay.isBefore(todayDay);
  }

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final name =
        lead.business_name.isEmpty ? 'Untitled lead' : lead.business_name;
    final contactBits = <String>[
      if (lead.contact_person.isNotEmpty) lead.contact_person,
      if (lead.phone.isNotEmpty) lead.phone,
    ];

    return ProfileSurfaceCard(
      padding: 0,
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 13, 12, 13),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 42,
              height: 42,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: brandRed.withValues(alpha: dark ? .18 : .10),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                _initials(name),
                style: TextStyle(
                  color: brandRed,
                  fontWeight: FontWeight.w800,
                  fontSize: 14,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(
                          name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 15,
                            letterSpacing: -0.2,
                            color: Cx.text(context),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      LeadStatusPill(status: lead.status),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      LeadTypePill(type: lead.prospect_type),
                      if (lead.city.isNotEmpty) ...[
                        const SizedBox(width: 8),
                        Icon(
                          Icons.place_outlined,
                          size: 13,
                          color: Cx.textMuted(context),
                        ),
                        const SizedBox(width: 3),
                        Flexible(
                          child: Text(
                            lead.city,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: Cx.textMuted(context),
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  if (contactBits.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(
                      contactBits.join(' · '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Cx.text(context).withValues(alpha: .85),
                        fontSize: 12,
                      ),
                    ),
                  ],
                  if (lead.email.isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text(
                      lead.email,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 11,
                      ),
                    ),
                  ],
                  if (lead.next_follow_up_at != null) ...[
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: (_follow_up_overdue ? brandRed : Cx.blue)
                            .withValues(alpha: dark ? .16 : .08),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            _follow_up_overdue
                                ? Icons.warning_amber_rounded
                                : Icons.event_outlined,
                            size: 13,
                            color: _follow_up_overdue ? brandRed : Cx.blue,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            _follow_up_overdue
                                ? 'Overdue · ${lead_format_date(lead.next_follow_up_at)}'
                                : 'Follow-up · ${lead_format_date(lead.next_follow_up_at)}',
                            style: TextStyle(
                              color: _follow_up_overdue ? brandRed : Cx.blue,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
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
                color: Cx.textMuted(context),
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _initials(String name) {
    final parts = name
        .trim()
        .split(RegExp(r'\s+'))
        .where((p) => p.isNotEmpty)
        .toList();
    if (parts.isEmpty) return '?';
    if (parts.length == 1) {
      final s = parts.first;
      return s.substring(0, s.length >= 2 ? 2 : 1).toUpperCase();
    }
    return ('${parts[0][0]}${parts[1][0]}').toUpperCase();
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({
    required this.filtered,
    this.onClear,
    required this.onCreate,
  });

  final bool filtered;
  final VoidCallback? onClear;
  final VoidCallback onCreate;

  @override
  Widget build(BuildContext context) {
    return ProfileSurfaceCard(
      padding: 24,
      child: Column(
        children: [
          Container(
            width: 56,
            height: 56,
            decoration: BoxDecoration(
              color: brandRed.withValues(alpha: .10),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.trending_up_rounded,
              color: brandRed,
              size: 28,
            ),
          ),
          const SizedBox(height: 14),
          Text(
            filtered ? 'No matching leads' : 'No leads yet',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 16,
              color: Cx.text(context),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            filtered
                ? 'Try adjusting search or filters to see more results.'
                : 'Capture your first pre-partner lead to start tracking follow-ups.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 13,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 16),
          if (filtered && onClear != null)
            OutlinedButton(
              onPressed: onClear,
              style: OutlinedButton.styleFrom(
                shape: RoundedRectangleBorder(borderRadius: Cx.brMd),
              ),
              child: const Text(
                'Clear filters',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
            )
          else
            FilledButton.icon(
              onPressed: onCreate,
              icon: const Icon(Icons.add_rounded, size: 18),
              label: const Text(
                'New lead',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
              style: FilledButton.styleFrom(
                backgroundColor: brandRed,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: Cx.brMd),
              ),
            ),
        ],
      ),
    );
  }
}

class _ErrorCard extends StatelessWidget {
  const _ErrorCard({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return ProfileSurfaceCard(
      padding: 16,
      accent: brandRed,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.error_outline_rounded, color: brandRed, size: 20),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Could not load leads',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    color: Cx.text(context),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            message,
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 12,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: onRetry,
            style: FilledButton.styleFrom(
              backgroundColor: brandRed,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: Cx.brMd),
            ),
            child: const Text(
              'Retry',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}

class _PaginationBar extends StatelessWidget {
  const _PaginationBar({
    required this.page,
    required this.totalPages,
    required this.total,
    required this.busy,
    required this.onPrev,
    required this.onNext,
  });

  final int page;
  final int totalPages;
  final int total;
  final bool busy;
  final VoidCallback onPrev;
  final VoidCallback onNext;

  @override
  Widget build(BuildContext context) {
    return ProfileSurfaceCard(
      padding: 8,
      child: Row(
        children: [
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(left: 8),
              child: Text(
                'Page $page of $totalPages · $total records',
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
          IconButton(
            tooltip: 'Previous page',
            onPressed: busy || page <= 1 ? null : onPrev,
            icon: const Icon(Icons.chevron_left_rounded),
          ),
          Container(
            constraints: const BoxConstraints(minWidth: 28),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: brandRed.withValues(alpha: .10),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              '$page',
              style: const TextStyle(
                fontWeight: FontWeight.w800,
                color: brandRed,
              ),
            ),
          ),
          IconButton(
            tooltip: 'Next page',
            onPressed: busy || page >= totalPages ? null : onNext,
            icon: const Icon(Icons.chevron_right_rounded),
          ),
        ],
      ),
    );
  }
}
