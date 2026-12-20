import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';

/// Exact GEB W3C Design System tokens (`packages/tokens/geb.tokens.json`).
class GebColors {
  const GebColors._();

  static const Color ink = Color(0xFF111111);
  static const Color ground = Color(0xFFF4F2EE);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color inkSoft = Color(0xFF33312D);
  static const Color muted = Color(0xFF5C5A55);
  static const Color subtle = Color(0xFF8A8780);
  static const Color line = Color(0xFFDAD6CE);
  static const Color linePanel = Color(0xFFE4E0D8);
  static const Color lineSoft = Color(0xFFEFECE6);
  static const Color tile = Color(0xFFE9E6DF);
  static const Color tileDeep = Color(0xFFCFCBC3);

  static const Color darkSurface = Color(0xFF1E1E1E);
  static const Color darkLine = Color(0xFF33312D);
  static const Color darkLineStrong = Color(0xFF5C5A55);
  static const Color darkText = Color(0xFFF4F2EE);
  static const Color darkTextMuted = Color(0xFFCFCBC3);

  static const Color signal = Color(0xFFFF5A1F);
  static const Color signalRing = Color(0xFFFFE0D2);
  static const Color signalWash = Color(0xFFFFF7F2);

  static const Color success = Color(0xFF1F7A4D);
  static const Color successBg = Color(0xFFEAF3EE);
  static const Color successText = Color(0xFF1F5C3C);
  static const Color warningBg = Color(0xFFFFF1E8);
  static const Color warningText = Color(0xFF7A2E00);
  static const Color discountText = Color(0xFFB23A00);
  static const Color infoBg = Color(0xFFE7EEF9);
  static const Color infoText = Color(0xFF1D3E73);

  static const Map<String, Color> swatches = <String, Color>{
    'Black': Color(0xFF111111),
    'Bone': Color(0xFFD9D1C2),
    'Signal': Color(0xFFFF5A1F),
    'Navy': Color(0xFF22314F),
    'Olive': Color(0xFF5B6340),
    'Rust': Color(0xFF9A3F1E),
    'Ash': Color(0xFF8A8780),
    'Brown': Color(0xFF5C4033),
  };

  static Color parseHex(String hex, {String? colourName}) {
    if (colourName != null && swatches.containsKey(colourName)) {
      return swatches[colourName]!;
    }
    final clean = hex.replaceAll('#', '').trim();
    if (clean.length == 6) {
      final parsed = int.tryParse('FF$clean', radix: 16);
      if (parsed != null) return Color(parsed);
    }
    return subtle;
  }
}

class GebTypography {
  const GebTypography._();

  static bool useNetworkFonts = true;

  static TextStyle display(
    double size, {
    Color color = GebColors.ink,
    double height = 1.0,
  }) {
    if (!useNetworkFonts) {
      return TextStyle(
        fontSize: size,
        fontWeight: FontWeight.w900,
        letterSpacing: -0.4,
        height: height,
        color: color,
      );
    }
    return GoogleFonts.archivoBlack(
      fontSize: size,
      fontWeight: FontWeight.w400,
      letterSpacing: -0.3,
      height: height,
      color: color,
    );
  }

  static TextStyle eyebrow({Color color = GebColors.muted}) {
    return body(
      11.5,
      weight: FontWeight.w700,
      color: color,
      letterSpacing: 1.4,
    );
  }

  static TextStyle label({Color color = GebColors.ink}) {
    return body(
      12.5,
      weight: FontWeight.w700,
      color: color,
      letterSpacing: 0.8,
    );
  }

  static TextStyle body(
    double size, {
    FontWeight weight = FontWeight.w400,
    Color color = GebColors.ink,
    double height = 1.4,
    double letterSpacing = 0,
    TextDecoration? decoration,
  }) {
    if (!useNetworkFonts) {
      return TextStyle(
        fontSize: size,
        fontWeight: weight,
        color: color,
        height: height,
        letterSpacing: letterSpacing,
        decoration: decoration,
      );
    }
    return GoogleFonts.inter(
      fontSize: size,
      fontWeight: weight,
      color: color,
      height: height,
      letterSpacing: letterSpacing,
      decoration: decoration,
    );
  }
}

ThemeData buildGebTheme() {
  return ThemeData(
    useMaterial3: true,
    scaffoldBackgroundColor: GebColors.ground,
    colorScheme: const ColorScheme.light(
      primary: GebColors.ink,
      onPrimary: GebColors.ground,
      secondary: GebColors.signal,
      onSecondary: GebColors.ink,
      surface: GebColors.surface,
      onSurface: GebColors.ink,
      outline: GebColors.line,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: GebColors.ground,
      foregroundColor: GebColors.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: true,
    ),
    dividerColor: GebColors.line,
    splashFactory: NoSplash.splashFactory,
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: GebColors.surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(6),
        borderSide: const BorderSide(color: GebColors.line),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(6),
        borderSide: const BorderSide(color: GebColors.line),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(6),
        borderSide: const BorderSide(color: GebColors.ink, width: 2),
      ),
    ),
  );
}
