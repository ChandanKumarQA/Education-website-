import 'package:flutter/material.dart';

class ExamIcon extends StatelessWidget {
  final String name;
  final String? slug;
  final String? shortName;
  final String? categorySlug;
  final String? logoUrl;
  final double size;

  const ExamIcon({
    super.key,
    required this.name,
    this.slug,
    this.shortName,
    this.categorySlug,
    this.logoUrl,
    this.size = 46,
  });

  ({List<Color> colors, IconData icon}) _style() {
    final s = '${slug ?? ''} ${shortName ?? name} ${categorySlug ?? ''}'.toLowerCase();

    if (s.contains('ssc')) {
      return (colors: const [Color(0xFF2563EB), Color(0xFF4338CA)], icon: Icons.shield_outlined);
    }
    if (s.contains('rrb') || s.contains('railway') || (s.contains('ntpc') && !s.contains('psu'))) {
      return (colors: const [Color(0xFFDC2626), Color(0xFFBE123C)], icon: Icons.train_outlined);
    }
    if (s.contains('gate')) {
      return (colors: const [Color(0xFF4338CA), Color(0xFF0891B2)], icon: Icons.hexagon_outlined);
    }
    if (s.contains('isro')) {
      return (colors: const [Color(0xFFF97316), Color(0xFF1D4ED8)], icon: Icons.rocket_launch_outlined);
    }
    if (s.contains('drdo')) {
      return (colors: const [Color(0xFF1E293B), Color(0xFF1E40AF)], icon: Icons.radar_outlined);
    }
    if (s.contains('upsc') || s.contains('ias') || s.contains('ese')) {
      return (colors: const [Color(0xFFB45309), Color(0xFF9F1239)], icon: Icons.account_balance_outlined);
    }
    if (s.contains('ibps') || s.contains('sbi') || s.contains('bank')) {
      return (colors: const [Color(0xFF059669), Color(0xFF0F766E)], icon: Icons.currency_rupee_rounded);
    }
    if (s.contains('ctet') || s.contains('teach')) {
      return (colors: const [Color(0xFF0D9488), Color(0xFF0E7490)], icon: Icons.school_outlined);
    }
    if (s.contains('nda') || s.contains('defen') || s.contains('cds')) {
      return (colors: const [Color(0xFF4D7C0F), Color(0xFF065F46)], icon: Icons.star_outline_rounded);
    }
    if (s.contains('police') || s.contains('upp')) {
      return (colors: const [Color(0xFFD97706), Color(0xFF1E293B)], icon: Icons.local_police_outlined);
    }
    if (s.contains('psu') || s.contains('bhel') || s.contains('bel') || s.contains('ongc') || s.contains('nhpc') || s.contains('iocl')) {
      return (colors: const [Color(0xFFF59E0B), Color(0xFFC2410C)], icon: Icons.bolt_rounded);
    }
    if (s.contains('je') || s.contains('ae') || s.contains('eng') || s.contains('tech')) {
      return (colors: const [Color(0xFF0284C7), Color(0xFF4338CA)], icon: Icons.settings_outlined);
    }
    return (colors: const [Color(0xFF7C3AED), Color(0xFF4338CA)], icon: Icons.account_balance_outlined);
  }

  @override
  Widget build(BuildContext context) {
    final raw = (logoUrl ?? '').trim();
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return Container(
        width: size,
        height: size,
        padding: const EdgeInsets.all(5),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Image.network(
          raw,
          fit: BoxFit.contain,
          errorBuilder: (_, __, ___) => _fallback(),
        ),
      );
    }
    return _fallback();
  }

  Widget _fallback() {
    final st = _style();
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: st.colors,
        ),
        borderRadius: BorderRadius.circular(14),
        boxShadow: [
          BoxShadow(
            color: st.colors.first.withValues(alpha: 0.25),
            blurRadius: 8,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Icon(st.icon, color: Colors.white, size: size * 0.48),
    );
  }
}
