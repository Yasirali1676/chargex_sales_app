import 'package:material_ui/material_ui.dart';

import '../../constants/prospect_workflow.dart';
import '../../models/api_response.dart';
import '../../models/prospect.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import 'lead_form_screen.dart';
import 'lead_shared_widgets.dart';

class LeadDetailScreen extends StatefulWidget {
  const LeadDetailScreen({
    super.key,
    required this.store,
    required this.prospectId,
    this.initial,
  });

  final SalesStore store;
  final String prospectId;
  final Prospect? initial;

  @override
  State<LeadDetailScreen> createState() => _LeadDetailScreenState();
}

class _LeadDetailScreenState extends State<LeadDetailScreen> {
  Prospect? _detail;
  bool _loading = true;
  String? _error;
  bool _status_busy = false;
  String? _next_status;
  final _status_notes = TextEditingController();

  @override
  void initState() {
    super.initState();
    _detail = widget.initial;
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _status_notes.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final detail = await widget.store.fetch_prospect(widget.prospectId);
      if (!mounted) return;
      setState(() {
        _detail = detail;
        _next_status = null;
        _status_notes.clear();
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error is ApiException
            ? error.message
            : 'Could not load lead details.';
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _edit() async {
    final current = _detail;
    if (current == null) return;
    final updated = await Navigator.of(context).push<Prospect>(
      MaterialPageRoute(
        builder: (_) => LeadFormScreen(
          store: widget.store,
          existing: current,
        ),
      ),
    );
    if (updated != null && mounted) {
      setState(() => _detail = updated);
      await _load();
    }
  }

  Future<void> _delete() async {
    final current = _detail;
    if (current == null) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete this lead?'),
        content: Text(
          '${current.business_name.isEmpty ? 'This lead' : current.business_name} will be removed from Leads Management.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Back'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            style: FilledButton.styleFrom(backgroundColor: brandRed),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await widget.store.delete_prospect(current.id);
      if (!mounted) return;
      CxToast.success(context, message: 'Lead deleted.');
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      CxToast.error(
        context,
        message: error is ApiException
            ? error.message
            : 'Could not delete lead.',
      );
    }
  }

  Future<void> _review_status_change() async {
    final current = _detail;
    final next = _next_status;
    if (current == null || next == null || next.isEmpty || _status_busy) return;

    final notes = _status_notes.text.trim();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Confirm status change'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Apply this status transition?'),
            const SizedBox(height: 12),
            Row(
              children: [
                LeadStatusPill(status: current.status),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: Icon(
                    Icons.arrow_forward_rounded,
                    size: 16,
                    color: Cx.textMuted(context),
                  ),
                ),
                LeadStatusPill(status: next),
              ],
            ),
            if (notes.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(
                notes,
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 12,
                ),
              ),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Back'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            style: FilledButton.styleFrom(backgroundColor: brandRed),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    setState(() => _status_busy = true);
    try {
      final updated = await widget.store.update_prospect_status(
        id: current.id,
        status: next,
        notes: notes.isEmpty ? null : notes,
      );
      if (!mounted) return;
      setState(() {
        _detail = updated;
        _next_status = null;
        _status_notes.clear();
      });
      CxToast.success(
        context,
        title: 'Status updated',
        message: prospect_status_label(next),
      );
      await _load();
    } catch (error) {
      if (!mounted) return;
      CxToast.error(
        context,
        title: 'Status not updated',
        message: error is ApiException
            ? error.message
            : 'Failed to update lead status.',
      );
    } finally {
      if (mounted) setState(() => _status_busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final detail = _detail;
    return Scaffold(
      backgroundColor: Cx.page(context),
      appBar: AppBar(
        title: const Text('Lead Details'),
        actions: [
          if (detail != null)
            IconButton(
              tooltip: 'Edit',
              onPressed: _loading ? null : _edit,
              icon: const Icon(Icons.edit_outlined),
            ),
        ],
      ),
      body: SoftPageBackground(
        child: _loading && detail == null
            ? const Center(
                child: CircularProgressIndicator(color: brandRed),
              )
            : _error != null && detail == null
                ? _ErrorBody(message: _error!, onRetry: _load)
                : RefreshIndicator(
                    color: brandRed,
                    onRefresh: _load,
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
                      children: [
                        if (detail != null) ...[
                          Text(
                            detail.business_name.isEmpty
                                ? 'Lead'
                                : detail.business_name,
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 20,
                              color: Cx.text(context),
                              letterSpacing: -0.3,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            children: [
                              LeadTypePill(type: detail.prospect_type),
                              LeadStatusPill(status: detail.status),
                            ],
                          ),
                          const SizedBox(height: 16),
                          _pipelineCard(detail),
                          const SizedBox(height: 12),
                          _changeStatusCard(detail),
                          const SizedBox(height: 12),
                          _historyCard(detail),
                          const SizedBox(height: 12),
                          _profileCard(detail),
                          const SizedBox(height: 12),
                          LeadSectionCard(
                            title: 'Notes',
                            child: Text(
                              detail.notes.isEmpty ? '—' : detail.notes,
                              style: TextStyle(
                                color: detail.notes.isEmpty
                                    ? Cx.textMuted(context)
                                    : Cx.text(context),
                                fontSize: 13,
                                height: 1.4,
                                fontStyle: detail.notes.isEmpty
                                    ? FontStyle.italic
                                    : FontStyle.normal,
                              ),
                            ),
                          ),
                          const SizedBox(height: 12),
                          LeadSectionCard(
                            title: 'Record',
                            child: Column(
                              children: [
                                LeadDetailRow(
                                  label: 'Created',
                                  value: lead_format_datetime(detail.created_at),
                                  mono: true,
                                ),
                                LeadDetailRow(
                                  label: 'Updated',
                                  value: lead_format_datetime(detail.updated_at),
                                  mono: true,
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 20),
                          Row(
                            children: [
                              Expanded(
                                child: OutlinedButton(
                                  onPressed: _delete,
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: brandRed,
                                    side: BorderSide(
                                      color: brandRed.withValues(alpha: .55),
                                    ),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: Cx.brMd,
                                    ),
                                  ),
                                  child: const Text(
                                    'Delete',
                                    style: TextStyle(fontWeight: FontWeight.w700),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: OutlinedButton(
                                  onPressed: _edit,
                                  style: OutlinedButton.styleFrom(
                                    shape: RoundedRectangleBorder(
                                      borderRadius: Cx.brMd,
                                    ),
                                  ),
                                  child: const Text(
                                    'Edit',
                                    style: TextStyle(fontWeight: FontWeight.w700),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: FilledButton(
                                  onPressed: () => Navigator.pop(context),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: brandRed,
                                    foregroundColor: Colors.white,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: Cx.brMd,
                                    ),
                                  ),
                                  child: const Text(
                                    'Close',
                                    style: TextStyle(fontWeight: FontWeight.w700),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
      ),
    );
  }

  Widget _pipelineCard(Prospect detail) {
    final current = detail.status.toUpperCase();
    final onSide = prospect_side_outcomes.contains(current);
    return LeadSectionCard(
      title: 'Lead Progress',
      trailing: LeadStatusPill(status: current),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final step in prospect_pipeline_statuses)
                _PipelineChip(
                  label: prospect_status_label(step),
                  active: step == current,
                  passed: prospect_pipeline_statuses.indexOf(step) <=
                          prospect_pipeline_statuses.indexOf(current) &&
                      !onSide &&
                      prospect_pipeline_statuses.contains(current),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final step in prospect_side_outcomes)
                _PipelineChip(
                  label: prospect_status_label(step),
                  active: step == current,
                  passed: false,
                  side: true,
                ),
            ],
          ),
          if (onSide) ...[
            const SizedBox(height: 8),
            Text(
              'This lead is on a side outcome (${prospect_status_label(current)}), outside the main funnel.',
              style: TextStyle(
                color: Cx.textMuted(context),
                fontSize: 11,
                height: 1.35,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _changeStatusCard(Prospect detail) {
    final allowed = prospect_allowed_transitions(detail.status);
    if (allowed.isEmpty) {
      return LeadSectionCard(
        title: 'Status',
        child: Row(
          children: [
            LeadStatusPill(status: detail.status),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'No further transitions are available from this status.',
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 12,
                ),
              ),
            ),
          ],
        ),
      );
    }

    return LeadSectionCard(
      title: 'Change Status',
      trailing: LeadStatusPill(status: detail.status),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          CxSelectField<String>(
            label: 'Next Status *',
            hint: 'Select next status…',
            value: _next_status,
            items: [
              for (final s in allowed)
                CxSelectOption(value: s, label: prospect_status_label(s)),
            ],
            onChanged: _status_busy
                ? null
                : (v) => setState(() => _next_status = v),
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _status_notes,
            enabled: !_status_busy,
            maxLength: 2000,
            maxLines: 2,
            decoration: Cx.fieldDecoration(
              context,
              label: 'Notes',
              hint: 'Note for this status change',
            ),
          ),
          const SizedBox(height: 8),
          Align(
            alignment: Alignment.centerRight,
            child: FilledButton(
              onPressed: (_next_status == null || _status_busy)
                  ? null
                  : _review_status_change,
              style: FilledButton.styleFrom(
                backgroundColor: brandRed,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: Cx.brMd),
              ),
              child: _status_busy
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Text(
                      'Review change',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _historyCard(Prospect detail) {
    final entries = [...detail.status_history]
      ..sort((a, b) {
        final ta = a.timestamp?.millisecondsSinceEpoch ?? 0;
        final tb = b.timestamp?.millisecondsSinceEpoch ?? 0;
        return ta.compareTo(tb);
      });

    return LeadSectionCard(
      title: 'What Happened',
      subtitle: 'Full timeline of status changes for this lead.',
      child: entries.isEmpty
          ? Text(
              'No activity yet. Status changes appear here as you progress the lead.',
              style: TextStyle(
                color: Cx.textMuted(context),
                fontSize: 12,
                fontStyle: FontStyle.italic,
              ),
            )
          : Column(
              children: [
                for (var i = 0; i < entries.length; i++) ...[
                  if (i > 0) const SizedBox(height: 8),
                  _HistoryTile(
                    entry: entries[i],
                    isLast: i == entries.length - 1,
                  ),
                ],
              ],
            ),
    );
  }

  Widget _profileCard(Prospect detail) {
    return LeadSectionCard(
      title: 'Profile',
      child: Column(
        children: [
          LeadDetailRow(
            label: 'Business Name',
            value: lead_display(detail.business_name),
          ),
          LeadDetailRow(
            label: 'Lead Type',
            value: prospect_type_label(detail.prospect_type),
          ),
          LeadDetailRow(
            label: 'Status',
            value: '',
            valueWidget: LeadStatusPill(status: detail.status),
          ),
          LeadDetailRow(
            label: 'Contact Person',
            value: lead_display(detail.contact_person),
          ),
          LeadDetailRow(
            label: 'Phone',
            value: lead_display(detail.phone),
            mono: true,
          ),
          LeadDetailRow(
            label: 'Email',
            value: lead_display(detail.email),
          ),
          LeadDetailRow(
            label: 'Next Follow-up',
            value: lead_format_date(detail.next_follow_up_at),
          ),
          LeadDetailRow(
            label: 'City',
            value: lead_display(detail.city),
          ),
          LeadDetailRow(
            label: 'Area',
            value: lead_display(detail.area),
          ),
          LeadDetailRow(
            label: 'Address',
            value: lead_display(detail.address),
          ),
        ],
      ),
    );
  }
}

class _PipelineChip extends StatelessWidget {
  const _PipelineChip({
    required this.label,
    required this.active,
    required this.passed,
    this.side = false,
  });

  final String label;
  final bool active;
  final bool passed;
  final bool side;

  @override
  Widget build(BuildContext context) {
    final color = active
        ? brandRed
        : side
            ? (label.toLowerCase().contains('hold')
                ? const Color(0xFFEA580C)
                : brandRed)
            : passed
                ? Cx.green
                : const Color(0xFF64748B);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: active ? .18 : .10),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: color.withValues(alpha: active ? .55 : .28),
          width: active ? 1.4 : 1,
        ),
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

class _HistoryTile extends StatelessWidget {
  const _HistoryTile({required this.entry, required this.isLast});

  final ProspectStatusHistoryEntry entry;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final headline = entry.from_status == null
        ? 'Lead created as ${prospect_status_label(entry.to_status)}'
        : 'Moved to ${prospect_status_label(entry.to_status)}';

    return ProfileSurfaceCard(
      padding: 12,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: isLast ? brandRed : Cx.green,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  headline,
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 12,
                    color: Cx.text(context),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              if (entry.from_status != null) ...[
                LeadStatusPill(status: entry.from_status!),
                Icon(
                  Icons.arrow_forward_rounded,
                  size: 14,
                  color: Cx.textMuted(context),
                ),
              ],
              LeadStatusPill(status: entry.to_status),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            [
              lead_format_datetime(entry.timestamp),
              if (entry.actor_name.isNotEmpty) 'by ${entry.actor_name}',
            ].join(' · '),
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 11,
              fontFamily: 'monospace',
            ),
          ),
          if (entry.notes.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              entry.notes,
              style: TextStyle(
                color: Cx.textMuted(context),
                fontSize: 12,
                height: 1.35,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _ErrorBody extends StatelessWidget {
  const _ErrorBody({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              message,
              textAlign: TextAlign.center,
              style: TextStyle(color: Cx.textMuted(context)),
            ),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: onRetry,
              style: FilledButton.styleFrom(backgroundColor: brandRed),
              child: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }
}
