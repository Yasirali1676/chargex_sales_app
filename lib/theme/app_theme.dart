import 'package:material_ui/material_ui.dart';

import 'app_colors.dart';

/// Soft pastel accents used across cards / chips / icons.
class Cx {
  Cx._();

  static const blue = Color(0xFF4B8BF5);
  static const blueSoft = Color(0xFFE8F1FF);
  static const orange = Color(0xFFF08A3A);
  static const orangeSoft = Color(0xFFFFF0E4);
  static const green = Color(0xFF2FA36B);
  static const greenSoft = Color(0xFFE6F7EF);
  static const purple = Color(0xFF7B6CF0);
  static const purpleSoft = Color(0xFFF0ECFF);
  static const pink = Color(0xFFE85D6A);
  static const pinkSoft = Color(0xFFFFEBEE);
  static const peach = Color(0xFFFFC4A8);
  static const sky = Color(0xFFB7D4F8);

  static const radiusSm = 10.0;
  static const radiusMd = 14.0;
  static const radiusLg = 16.0;
  static const radiusXl = 20.0;

  static bool isDark(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark;

  static Color text(BuildContext context) =>
      isDark(context) ? darkInk : ink;

  static Color textMuted(BuildContext context) =>
      isDark(context) ? darkMuted : mutedInk;

  static Color surface(BuildContext context) =>
      isDark(context) ? darkPanel : Colors.white;

  static Color page(BuildContext context) =>
      isDark(context) ? darkPage : pageColor;

  static List<BoxShadow> softShadowFor(BuildContext context) => [
        BoxShadow(
          color: Colors.black.withValues(alpha: isDark(context) ? .35 : .04),
          blurRadius: isDark(context) ? 18 : 12,
          offset: const Offset(0, 4),
        ),
      ];

  static List<BoxShadow> get softShadow => [
        BoxShadow(
          color: Colors.black.withValues(alpha: .04),
          blurRadius: 12,
          offset: const Offset(0, 4),
        ),
      ];

  static BorderRadius get brSm => BorderRadius.circular(radiusSm);
  static BorderRadius get brMd => BorderRadius.circular(radiusMd);
  static BorderRadius get brLg => BorderRadius.circular(radiusLg);
  static BorderRadius get brXl => BorderRadius.circular(radiusXl);

  static InputDecoration fieldDecoration(
    BuildContext context, {
    String? label,
    String? hint,
    Widget? suffix,
  }) {
    final dark = isDark(context);
    final border = OutlineInputBorder(
      borderRadius: brMd,
      borderSide: BorderSide(
        color: dark ? darkEdge : Theme.of(context).dividerColor.withValues(alpha: .45),
      ),
    );
    return InputDecoration(
      labelText: label,
      hintText: hint,
      hintStyle: TextStyle(
        color: textMuted(context),
        fontSize: 14,
      ),
      labelStyle: TextStyle(color: textMuted(context)),
      suffixIcon: suffix,
      filled: true,
      fillColor: dark ? darkPanelElevated : Colors.white,
      border: border,
      enabledBorder: border,
      focusedBorder: OutlineInputBorder(
        borderRadius: brMd,
        borderSide: BorderSide(
          color: dark ? brandRed.withValues(alpha: .9) : brandRed,
          width: 1.4,
        ),
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
    );
  }

  static ThemeData theme({required bool darkMode}) {
    if (darkMode) {
      const scheme = ColorScheme.dark(
        primary: brandRed,
        onPrimary: Colors.white,
        secondary: Color(0xFF6B9BFF),
        onSecondary: Colors.white,
        tertiary: Color(0xFF9B8CFF),
        surface: darkPage,
        onSurface: darkInk,
        onSurfaceVariant: darkMuted,
        surfaceContainerHighest: darkPanelElevated,
        surfaceContainerHigh: darkPanel,
        outline: darkEdge,
        outlineVariant: Color(0xFF343B4A),
        error: Color(0xFFFF6B6B),
      );
      final base = ThemeData(
        useMaterial3: true,
        brightness: Brightness.dark,
        colorScheme: scheme,
        scaffoldBackgroundColor: darkPage,
        cardColor: darkPanel,
        dividerColor: darkEdge,
        canvasColor: darkPage,
      );
      return base.copyWith(
        textTheme: base.textTheme.apply(
          bodyColor: darkInk,
          displayColor: darkInk,
        ),
        iconTheme: const IconThemeData(color: darkMuted),
        primaryIconTheme: const IconThemeData(color: darkInk),
        appBarTheme: const AppBarTheme(
          backgroundColor: darkPage,
          foregroundColor: darkInk,
          elevation: 0,
          scrolledUnderElevation: 0,
          surfaceTintColor: Colors.transparent,
          centerTitle: false,
          toolbarHeight: 52,
          titleSpacing: 4,
          iconTheme: IconThemeData(color: darkMuted, size: 22),
          actionsIconTheme: IconThemeData(color: darkInk, size: 22),
          titleTextStyle: TextStyle(
            color: darkInk,
            fontWeight: FontWeight.w800,
            fontSize: 17,
            letterSpacing: -0.25,
            height: 1.15,
          ),
        ),
        chipTheme: ChipThemeData(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          side: const BorderSide(color: darkEdge),
          selectedColor: brandRed.withValues(alpha: .22),
          backgroundColor: darkPanelElevated,
          checkmarkColor: brandRed,
          labelStyle: const TextStyle(
            fontWeight: FontWeight.w700,
            fontSize: 12,
            color: darkInk,
          ),
          secondaryLabelStyle: const TextStyle(
            fontWeight: FontWeight.w700,
            fontSize: 12,
            color: darkInk,
          ),
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 0),
        ),
        dialogTheme: DialogThemeData(
          shape: RoundedRectangleBorder(borderRadius: brXl),
          backgroundColor: darkPanel,
          titleTextStyle: const TextStyle(
            color: darkInk,
            fontWeight: FontWeight.w800,
            fontSize: 18,
          ),
        ),
        bottomSheetTheme: const BottomSheetThemeData(
          backgroundColor: darkPanel,
          modalBackgroundColor: darkPanel,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
          ),
          showDragHandle: true,
          dragHandleColor: darkMuted,
        ),
        switchTheme: SwitchThemeData(
          thumbColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.selected)) return Colors.white;
            return darkMuted;
          }),
          trackColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.selected)) {
              return const Color(0xFF5B6C9A);
            }
            return darkEdge;
          }),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            backgroundColor: brandRed,
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(borderRadius: brMd),
            elevation: 0,
          ),
        ),
        outlinedButtonTheme: OutlinedButtonThemeData(
          style: OutlinedButton.styleFrom(
            foregroundColor: darkInk,
            side: const BorderSide(color: darkEdge),
            shape: RoundedRectangleBorder(borderRadius: brMd),
          ),
        ),
        listTileTheme: const ListTileThemeData(
          iconColor: darkMuted,
          textColor: darkInk,
        ),
        inputDecorationTheme: InputDecorationTheme(
          labelStyle: const TextStyle(color: darkMuted),
          hintStyle: const TextStyle(color: darkMuted),
          filled: true,
          fillColor: darkPanelElevated,
          border: OutlineInputBorder(borderRadius: brMd),
          enabledBorder: OutlineInputBorder(
            borderRadius: brMd,
            borderSide: const BorderSide(color: darkEdge),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: brMd,
            borderSide: BorderSide(
              color: brandRed.withValues(alpha: .9),
              width: 1.4,
            ),
          ),
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        ),
      );
    }

    final scheme = ColorScheme.fromSeed(
      seedColor: brandRed,
      brightness: Brightness.light,
    ).copyWith(
      primary: brandRed,
      secondary: blue,
      tertiary: purple,
    );
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: pageColor,
      cardColor: Colors.white,
      dividerColor: const Color(0xFFE4E7EC),
      appBarTheme: AppBarTheme(
        backgroundColor: Colors.white,
        foregroundColor: ink,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        centerTitle: false,
        toolbarHeight: 52,
        titleSpacing: 4,
        iconTheme: const IconThemeData(color: mutedInk, size: 22),
        actionsIconTheme: const IconThemeData(color: ink, size: 22),
        titleTextStyle: const TextStyle(
          color: ink,
          fontWeight: FontWeight.w800,
          fontSize: 17,
          letterSpacing: -0.25,
          height: 1.15,
        ),
      ),
      chipTheme: ChipThemeData(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        side: const BorderSide(color: Color(0xFFE4D5D2)),
        selectedColor: brandRed.withValues(alpha: .12),
        backgroundColor: Colors.white,
        checkmarkColor: brandRed,
        labelStyle: const TextStyle(
          fontWeight: FontWeight.w700,
          fontSize: 12,
          color: ink,
        ),
        secondaryLabelStyle: const TextStyle(
          fontWeight: FontWeight.w700,
          fontSize: 12,
          color: ink,
        ),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 0),
      ),
      dialogTheme: DialogThemeData(
        shape: RoundedRectangleBorder(borderRadius: brXl),
        backgroundColor: Colors.white,
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: pageColor,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
        ),
        showDragHandle: true,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: brandRed,
          foregroundColor: Colors.white,
          shape: RoundedRectangleBorder(borderRadius: brMd),
          elevation: 0,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: ink,
          side: BorderSide(color: scheme.outlineVariant.withValues(alpha: .7)),
          shape: RoundedRectangleBorder(borderRadius: brMd),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        labelStyle: const TextStyle(color: mutedInk),
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(borderRadius: brMd),
        enabledBorder: OutlineInputBorder(
          borderRadius: brMd,
          borderSide: BorderSide(
            color: scheme.outlineVariant.withValues(alpha: .55),
          ),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: brMd,
          borderSide: const BorderSide(color: brandRed, width: 1.4),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      ),
    );
  }
}
