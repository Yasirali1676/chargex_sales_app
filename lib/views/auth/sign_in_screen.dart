import 'package:lottie/lottie.dart';
import 'package:material_ui/material_ui.dart';

import '../../services/auth_service.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import 'oauth_webview_screen.dart';

class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key, required this.store});
  final SalesStore store;

  @override
  State<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<SignInScreen> {
  static const _navy = Color(0xFF001A54);
  static const _mutedBlue = Color(0xFF6A82AB);
  static const _pageBlue = Color(0xFFF7F9FC);
  static const _skyDeep = Color(0xFFB0CFFF);
  static const _skyWash = Color(0xFFC9DCFF);
  static const _skySoft = Color(0xFFE8F1FF);

  bool _busy = false;

  Future<void> _sign_in_with_oneid() async {
    setState(() {
      _busy = true;
    });
    try {
      final result = await Navigator.of(context).push<OauthLoginResult>(
        MaterialPageRoute(builder: (_) => const OauthWebviewScreen()),
      );
      if (result == null) {
        setState(() => _busy = false);
        return;
      }
      await widget.store.complete_oauth_login(result);
    } catch (_) {
      // Sign-in UI keeps the OneID CTA; OAuth sheet already surfaced failures.
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final titleColor = dark ? darkInk : _navy;
    final bodyColor = dark ? darkMuted : _mutedBlue;

    return Scaffold(
      backgroundColor: dark ? darkPage : _pageBlue,
      body: _LoginBackdrop(
        dark: dark,
        child: SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final short = constraints.maxHeight < 700;
              final animH = (constraints.maxHeight * (short ? .28 : .32))
                  .clamp(168.0, short ? 220.0 : 260.0);
              return Center(
                child: SingleChildScrollView(
                  padding: EdgeInsets.fromLTRB(
                    24,
                    short ? 18 : 28,
                    24,
                    short ? 18 : 28,
                  ),
                  child: ConstrainedBox(
                    constraints: BoxConstraints(
                      maxWidth: 400,
                      minHeight: constraints.maxHeight - (short ? 36 : 56),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            Container(
                              width: 48,
                              height: 48,
                              decoration: BoxDecoration(
                                color: dark ? darkPanelElevated : Colors.white,
                                borderRadius: BorderRadius.circular(14),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(
                                      alpha: dark ? .35 : .08,
                                    ),
                                    blurRadius: 16,
                                    offset: const Offset(0, 6),
                                  ),
                                ],
                              ),
                              clipBehavior: Clip.antiAlias,
                              padding: const EdgeInsets.all(7),
                              child: Image.asset(
                                BrandAssets.icon_light,
                                fit: BoxFit.contain,
                                filterQuality: FilterQuality.high,
                                errorBuilder: (context, error, stackTrace) =>
                                    const Icon(
                                  Icons.bolt_rounded,
                                  color: brandRed,
                                  size: 22,
                                ),
                              ),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    'ChargeX Sales',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 20,
                                      letterSpacing: -0.3,
                                      color: titleColor,
                                      height: 1.1,
                                    ),
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    'Field sales companion',
                                    style: TextStyle(
                                      color: bodyColor,
                                      fontSize: 13,
                                      fontWeight: FontWeight.w400,
                                      height: 1.2,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        SizedBox(height: short ? 10 : 14),
                        SizedBox(
                          height: animH,
                          child: Lottie.asset(
                            BrandAssets.loginBusiness,
                            fit: BoxFit.contain,
                            repeat: true,
                            errorBuilder: (context, error, stackTrace) =>
                                Center(
                              child: Icon(
                                Icons.handshake_outlined,
                                size: 56,
                                color: bodyColor,
                              ),
                            ),
                          ),
                        ),
                        SizedBox(height: short ? 4 : 8),
                        Text(
                          'Sales on the move',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: short ? 22 : 24,
                            letterSpacing: -0.35,
                            height: 1.15,
                            color: titleColor,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          'Sign in with the same OneID used on the sales portal.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: bodyColor,
                            height: 1.45,
                            fontSize: 13.5,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        SizedBox(height: short ? 18 : 22),
                        // Material(
                        //   color: dark
                        //       ? const Color(0xFF4A6FA5).withValues(alpha: .18)
                        //       : _cardBlue,
                        //   borderRadius: BorderRadius.circular(16),
                        //   child: InkWell(
                        //     onTap: _busy ? null : _sign_in_with_oneid,
                        //     borderRadius: BorderRadius.circular(16),
                        //     child: Padding(
                        //       padding: const EdgeInsets.symmetric(
                        //         horizontal: 14,
                        //         vertical: 14,
                        //       ),
                        //       child: Row(
                        //         children: [
                        //           Container(
                        //             width: 36,
                        //             height: 36,
                        //             decoration: BoxDecoration(
                        //               color: dark
                        //                   ? const Color(0xFF4A6FA5)
                        //                       .withValues(alpha: .35)
                        //                   : Colors.white,
                        //               shape: BoxShape.circle,
                        //               boxShadow: dark
                        //                   ? null
                        //                   : [
                        //                       BoxShadow(
                        //                         color: _linkBlue.withValues(
                        //                           alpha: .12,
                        //                         ),
                        //                         blurRadius: 8,
                        //                         offset: const Offset(0, 2),
                        //                       ),
                        //                     ],
                        //             ),
                        //             child: Icon(
                        //               Icons.verified_user_rounded,
                        //               size: 18,
                        //               color: dark
                        //                   ? const Color(0xFF9BB7E8)
                        //                   : _linkBlue,
                        //             ),
                        //           ),
                        //           const SizedBox(width: 12),
                        //           Expanded(
                        //             child: Text(
                        //               'Secure OneID redirect',
                        //               style: TextStyle(
                        //                 color: titleColor,
                        //                 fontSize: 14,
                        //                 fontWeight: FontWeight.w700,
                        //                 letterSpacing: -0.1,
                        //               ),
                        //             ),
                        //           ),
                        //           Icon(
                        //             Icons.chevron_right_rounded,
                        //             color: dark
                        //                 ? const Color(0xFF9BB7E8)
                        //                 : _linkBlue,
                        //             size: 22,
                        //           ),
                        //         ],
                        //       ),
                        //     ),
                        //   ),
                        //     ),
                        //     if (_error != null) ...[
                        //      const SizedBox(height: 12),
                        //     Text(
                        //     _error!,
                        //     textAlign: TextAlign.center,
                        //     style: const TextStyle(
                        //       color: brandRed,
                        //       fontSize: 12,
                        //     ),
                        //   ),
                        // ],
                        SizedBox(height: short ? 14 : 16),
                        if (_busy)
                          const Center(
                            child: SizedBox(
                              width: 28,
                              height: 28,
                              child: CircularProgressIndicator(
                                color: brandRed,
                                strokeWidth: 2.4,
                              ),
                            ),
                          )
                        else
                          SizedBox(
                            height: 45,
                            width: double.infinity,
                            child: FilledButton.icon(
                              onPressed: _sign_in_with_oneid,
                              icon: const Icon(
                                Icons.login_rounded,
                                size: 20,
                              ),
                              label: const Text(
                                'Sign in with OneID',
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 15,
                                  letterSpacing: -0.1,
                                ),
                              ),
                              style: FilledButton.styleFrom(
                                backgroundColor: brandRed,
                                foregroundColor: Colors.white,
                                elevation: 0,
                                shadowColor: brandRed.withValues(alpha: .35),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(28),
                                ),
                              ),
                            ),
                          ),
                        SizedBox(height: short ? 16 : 20),
                        Row(
                          children: [
                            Expanded(
                              child: Divider(
                                color: dark
                                    ? darkEdge
                                    : const Color(0xFFE1E6EF),
                                thickness: 1,
                              ),
                            ),
                            Padding(
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 12),
                              child: Text(
                                'or',
                                style: TextStyle(
                                  color: bodyColor,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ),
                            Expanded(
                              child: Divider(
                                color: dark
                                    ? darkEdge
                                    : const Color(0xFFE1E6EF),
                                thickness: 1,
                              ),
                            ),
                          ],
                        ),
                        SizedBox(height: short ? 14 : 18),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.public_rounded,
                              size: 15,
                              color: bodyColor,
                            ),
                            const SizedBox(width: 6),
                            Text(
                              'sales.chargex.pk',
                              style: TextStyle(
                                color: bodyColor,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w500,
                                letterSpacing: 0.1,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

/// Soft full-screen login backdrop — layered top-right curves + subtle base.
class _LoginBackdrop extends StatelessWidget {
  const _LoginBackdrop({required this.dark, required this.child});

  final bool dark;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (dark) {
      return SoftPageBackground(child: child);
    }
    return Stack(
      fit: StackFit.expand,
      children: [
        const ColoredBox(color: _SignInScreenState._pageBlue),
        // Full-bleed painter keeps curves continuous (no clipped seams).
        const Positioned.fill(
          child: IgnorePointer(
            child: CustomPaint(painter: _LoginBackdropPainter()),
          ),
        ),
        child,
      ],
    );
  }
}

class _LoginBackdropPainter extends CustomPainter {
  const _LoginBackdropPainter();

  @override
  void paint(Canvas canvas, Size size) {
    // Soft page gradient (top slightly cooler).
    final page = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topRight,
        end: Alignment.bottomLeft,
        colors: [
          _SignInScreenState._skySoft.withValues(alpha: .55),
          _SignInScreenState._pageBlue,
          Colors.white,
        ],
        stops: const [0.0, .42, 1.0],
      ).createShader(Offset.zero & size);
    canvas.drawRect(Offset.zero & size, page);

    // Layer 1 — large deep wash (top-right).
    _drawSoftBlob(
      canvas,
      center: Offset(size.width * 1.02, size.height * -0.02),
      radius: size.width * .72,
      colors: [
        _SignInScreenState._skyDeep.withValues(alpha: .55),
        _SignInScreenState._skyWash.withValues(alpha: .28),
        _SignInScreenState._skyWash.withValues(alpha: 0),
      ],
      stops: const [0.0, .48, 1.0],
    );

    // Layer 2 — mid curve sweeping inward.
    final mid = Path()
      ..moveTo(size.width * .42, 0)
      ..cubicTo(
        size.width * .58,
        size.height * .04,
        size.width * .72,
        size.height * .12,
        size.width * .78,
        size.height * .22,
      )
      ..cubicTo(
        size.width * .86,
        size.height * .34,
        size.width * .98,
        size.height * .30,
        size.width * 1.08,
        size.height * .26,
      )
      ..lineTo(size.width * 1.08, -size.height * .05)
      ..close();
    canvas.drawPath(
      mid,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [
            _SignInScreenState._skyWash.withValues(alpha: .65),
            _SignInScreenState._skySoft.withValues(alpha: .35),
            _SignInScreenState._skySoft.withValues(alpha: 0),
          ],
        ).createShader(Offset.zero & size),
    );

    // Layer 3 — thinner ribbon curve under the main wash.
    final ribbon = Path()
      ..moveTo(size.width * .55, size.height * .10)
      ..cubicTo(
        size.width * .68,
        size.height * .16,
        size.width * .76,
        size.height * .28,
        size.width * .70,
        size.height * .36,
      )
      ..cubicTo(
        size.width * .64,
        size.height * .44,
        size.width * .78,
        size.height * .48,
        size.width * 1.05,
        size.height * .40,
      )
      ..lineTo(size.width * 1.05, size.height * .18)
      ..cubicTo(
        size.width * .88,
        size.height * .22,
        size.width * .82,
        size.height * .14,
        size.width * .72,
        size.height * .10,
      )
      ..close();
    canvas.drawPath(
      ribbon,
      Paint()
        ..color = _SignInScreenState._skySoft.withValues(alpha: .9)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 18),
    );
    canvas.drawPath(
      ribbon,
      Paint()..color = _SignInScreenState._skySoft.withValues(alpha: .75),
    );

    // Layer 4 — faint tertiary arc for depth.
    _drawSoftBlob(
      canvas,
      center: Offset(size.width * .92, size.height * .18),
      radius: size.width * .38,
      colors: [
        _SignInScreenState._skyWash.withValues(alpha: .22),
        _SignInScreenState._skySoft.withValues(alpha: 0),
      ],
      stops: const [0.0, 1.0],
    );

    // Subtle bottom continuity (same palette, low opacity).
    _drawSoftBlob(
      canvas,
      center: Offset(size.width * -0.05, size.height * 1.05),
      radius: size.width * .55,
      colors: [
        _SignInScreenState._skySoft.withValues(alpha: .55),
        _SignInScreenState._skySoft.withValues(alpha: 0),
      ],
      stops: const [0.0, 1.0],
    );
    _drawSoftBlob(
      canvas,
      center: Offset(size.width * 1.05, size.height * 1.02),
      radius: size.width * .48,
      colors: [
        _SignInScreenState._skyWash.withValues(alpha: .28),
        _SignInScreenState._skyWash.withValues(alpha: 0),
      ],
      stops: const [0.0, 1.0],
    );
  }

  void _drawSoftBlob(
    Canvas canvas, {
    required Offset center,
    required double radius,
    required List<Color> colors,
    required List<double> stops,
  }) {
    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..shader = RadialGradient(
          colors: colors,
          stops: stops,
        ).createShader(Rect.fromCircle(center: center, radius: radius)),
    );
  }

  @override
  bool shouldRepaint(covariant _LoginBackdropPainter oldDelegate) => false;
}

