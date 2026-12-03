import 'package:material_ui/material_ui.dart';

import '../../constants/prospect_workflow.dart';
import '../../models/api_response.dart';
import '../../models/prospect.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';

/// Create / edit lead form — same fields as web ProspectForm / ProspectEditForm.
class LeadFormScreen extends StatefulWidget {
  const LeadFormScreen({
    super.key,
    required this.store,
    this.existing,
  });

  final SalesStore store;
  final Prospect? existing;

  bool get is_edit => existing != null;

  @override
  State<LeadFormScreen> createState() => _LeadFormScreenState();
}

class _LeadFormScreenState extends State<LeadFormScreen> {
  final _form_key = GlobalKey<FormState>();
  late String _prospect_type;
  late final TextEditingController _business_name;
  late final TextEditingController _contact_person;
  late final TextEditingController _phone;
  late final TextEditingController _email;
  late final TextEditingController _city;
  late final TextEditingController _area;
  late final TextEditingController _address;
  late final TextEditingController _notes;
  DateTime? _follow_up;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    final e = widget.existing;
    _prospect_type = (e?.prospect_type.isNotEmpty == true)
        ? e!.prospect_type
        : 'RETAILER';
    _business_name = TextEditingController(text: e?.business_name ?? '');
    _contact_person = TextEditingController(text: e?.contact_person ?? '');
    _phone = TextEditingController(text: e?.phone ?? '');
    _email = TextEditingController(text: e?.email ?? '');
    _city = TextEditingController(text: e?.city ?? '');
    _area = TextEditingController(text: e?.area ?? '');
    _address = TextEditingController(text: e?.address ?? '');
    _notes = TextEditingController(text: e?.notes ?? '');
    _follow_up = e?.next_follow_up_at?.toLocal();
  }

  @override
  void dispose() {
    _business_name.dispose();
    _contact_person.dispose();
    _phone.dispose();
    _email.dispose();
    _city.dispose();
    _area.dispose();
    _address.dispose();
    _notes.dispose();
    super.dispose();
  }

  String _trim(TextEditingController c) => c.text.trim();

  Map<String, dynamic> _create_payload() {
    final payload = <String, dynamic>{
      'prospect_type': _prospect_type.toUpperCase(),
      'business_name': _trim(_business_name),
    };
    void put(String key, String value) {
      if (value.isNotEmpty) payload[key] = value;
    }

    put('phone', _trim(_phone));
    put('contact_person', _trim(_contact_person));
    put('email', _trim(_email));
    put('city', _trim(_city));
    put('area', _trim(_area));
    put('address', _trim(_address));
    put('notes', _trim(_notes));
    if (_follow_up != null) {
      payload['next_follow_up_at'] = _follow_up!.toUtc().toIso8601String();
    }
    return payload;
  }

  /// Edit PUT — empty optionals become null so clears persist (web parity).
  Map<String, dynamic> _update_payload() {
    return <String, dynamic>{
      'prospect_type': _prospect_type.toUpperCase(),
      'business_name': _trim(_business_name),
      'phone': _trim(_phone).isEmpty ? null : _trim(_phone),
      'contact_person':
          _trim(_contact_person).isEmpty ? null : _trim(_contact_person),
      'email': _trim(_email).isEmpty ? null : _trim(_email),
      'city': _trim(_city).isEmpty ? null : _trim(_city),
      'area': _trim(_area).isEmpty ? null : _trim(_area),
      'address': _trim(_address).isEmpty ? null : _trim(_address),
      'notes': _trim(_notes).isEmpty ? null : _trim(_notes),
      'next_follow_up_at': _follow_up?.toUtc().toIso8601String(),
    };
  }

  Future<void> _pick_follow_up() async {
    final now = DateTime.now();
    final initial = _follow_up ?? now;
    final date = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(now.year - 1),
      lastDate: DateTime(now.year + 5),
    );
    if (date == null || !mounted) return;
    setState(() {
      _follow_up = DateTime(date.year, date.month, date.day, 9);
    });
  }

  Future<void> _submit() async {
    if (_busy) return;
    if (!(_form_key.currentState?.validate() ?? false)) return;

    setState(() => _busy = true);
    try {
      final Prospect result;
      if (widget.is_edit) {
        result = await widget.store.update_prospect(
          widget.existing!.id,
          _update_payload(),
        );
      } else {
        result = await widget.store.create_prospect(_create_payload());
      }
      if (!mounted) return;
      CxToast.success(
        context,
        title: widget.is_edit ? 'Lead updated' : 'Lead created',
        message: result.business_name.isEmpty
            ? (widget.is_edit ? 'Changes saved.' : 'New lead added.')
            : result.business_name,
      );
      Navigator.of(context).pop(result);
    } catch (error) {
      if (!mounted) return;
      final message = error is ApiException
          ? error.message
          : 'Could not ${widget.is_edit ? 'update' : 'create'} lead.';
      CxToast.error(
        context,
        title: widget.is_edit ? 'Update failed' : 'Create failed',
        message: message,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Cx.page(context),
      appBar: AppBar(
        title: Text(widget.is_edit ? 'Edit Lead' : 'New Lead'),
        actions: [
          TextButton(
            onPressed: _busy ? null : _submit,
            child: _busy
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: brandRed,
                    ),
                  )
                : Text(
                    widget.is_edit ? 'Save' : 'Create',
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      color: brandRed,
                    ),
                  ),
          ),
        ],
      ),
      body: SoftPageBackground(
        child: Form(
          key: _form_key,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
            children: [
              Text(
                widget.is_edit
                    ? 'Update lead profile fields. Status changes happen on the detail screen.'
                    : 'Capture a pre-partner lead. Required fields are marked with an asterisk.',
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 12,
                  height: 1.35,
                ),
              ),
              const SizedBox(height: 16),
              CxSelectField<String>(
                label: 'Lead Type *',
                value: _prospect_type,
                items: [
                  for (final opt in prospect_type_options)
                    CxSelectOption(value: opt.value, label: opt.label),
                ],
                onChanged: (v) {
                  if (v == null) return;
                  setState(() => _prospect_type = v);
                },
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _business_name,
                textCapitalization: TextCapitalization.words,
                maxLength: 200,
                decoration: Cx.fieldDecoration(
                  context,
                  label: 'Business Name *',
                  hint: 'e.g. Acme Trading Co.',
                ),
                validator: (v) {
                  final t = (v ?? '').trim();
                  if (t.isEmpty) return 'Business name is required.';
                  if (t.length > 200) return 'At most 200 characters.';
                  return null;
                },
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _contact_person,
                textCapitalization: TextCapitalization.words,
                maxLength: 200,
                decoration: Cx.fieldDecoration(
                  context,
                  label: 'Contact Person',
                ),
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                maxLength: 30,
                decoration: Cx.fieldDecoration(context, label: 'Phone'),
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                decoration: Cx.fieldDecoration(context, label: 'Email'),
                validator: (v) {
                  final t = (v ?? '').trim();
                  if (t.isEmpty) return null;
                  if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(t)) {
                    return 'Enter a valid email address.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _city,
                textCapitalization: TextCapitalization.words,
                maxLength: 100,
                decoration: Cx.fieldDecoration(context, label: 'City'),
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _area,
                textCapitalization: TextCapitalization.words,
                maxLength: 100,
                decoration: Cx.fieldDecoration(context, label: 'Area'),
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _address,
                maxLength: 500,
                maxLines: 2,
                decoration: Cx.fieldDecoration(context, label: 'Address'),
              ),
              const SizedBox(height: 10),
              InkWell(
                onTap: _busy ? null : _pick_follow_up,
                borderRadius: Cx.brMd,
                child: InputDecorator(
                  decoration: Cx.fieldDecoration(
                    context,
                    label: 'Next Follow-up',
                    hint: 'Pick a date',
                    suffix: IconButton(
                      tooltip: _follow_up == null ? null : 'Clear',
                      onPressed: _follow_up == null || _busy
                          ? null
                          : () => setState(() => _follow_up = null),
                      icon: Icon(
                        _follow_up == null
                            ? Icons.event_outlined
                            : Icons.clear_rounded,
                        size: 18,
                        color: Cx.textMuted(context),
                      ),
                    ),
                  ),
                  child: Text(
                    _follow_up == null
                        ? 'Pick a date'
                        : shortDate(_follow_up!),
                    style: TextStyle(
                      color: _follow_up == null
                          ? Cx.textMuted(context)
                          : Cx.text(context),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _notes,
                maxLength: 5000,
                maxLines: 4,
                decoration: Cx.fieldDecoration(
                  context,
                  label: 'Notes',
                  hint: 'Optional context for the team',
                ),
              ),
              const SizedBox(height: 20),
              SizedBox(
                height: 48,
                width: double.infinity,
                child: FilledButton(
                  onPressed: _busy ? null : _submit,
                  style: FilledButton.styleFrom(
                    backgroundColor: brandRed,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: Cx.brMd),
                  ),
                  child: Text(
                    widget.is_edit ? 'Save changes' : 'Create lead',
                    style: const TextStyle(fontWeight: FontWeight.w700),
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
