"""Design tokens, taken from Native Shell's own gallery theme (examples/nsh-gallery-ui/theme.json).
Dark is the default scheme of Musico; light follows the system theme."""

FONT = 'Adwaita Sans'          # the GNOME/GTK4 system face; the app uses the platform font
MONO = 'Adwaita Mono'          # the TUI's cells

_light = dict(
    page='#F6F6F9', surface='#FFFFFF', sunken='#EEEFF2', side='#ECEDF0', border='#E4E4E7', borderStrong='#CACBCD',
    ink='#101319', text='#2A2D33', dim='#5F636A', faint='#9A9DA3',
    brand='#407DBF', brandHover='#407DBF', brandSoft='#ECF0F4', brandText='#2E5A8A', onBrand='#FFFFFF',
    gray='#4D5158', graySoft='#EEEFF2', red='#D43A4A', redSoft='#FBE7E9', amber='#B26A00', amberSoft='#FBF0E0',
    green='#4F8F1A', greenSoft='#E9F3DF', blue='#3D63D1', blueSoft='#E7ECFA', violet='#6E56C4', violetSoft='#EFEBF8',
)
_dark = dict(
    page='#16191F', surface='#1F2228', sunken='#2A2D33', side='#1A1D23', border='#2D3036', borderStrong='#393C42',
    ink='#EEEFF1', text='#D6D7DA', dim='#9A9EA5', faint='#6B6F76',
    brand='#6CA1DA', brandHover='#95BBE4', brandSoft='#191E24', brandText='#95BBE4', onBrand='#0D1926',
    gray='#B4B8BE', graySoft='#2A2D33', red='#FF6170', redSoft='#3A1D21', amber='#E3A457', amberSoft='#33260F',
    green='#8FC21F', greenSoft='#1F2A14', blue='#86A8E3', blueSoft='#18243A', violet='#AE97DE', violetSoft='#272040',
)
COLORS = {'light': _light, 'dark': _dark}
TONES = ('gray', 'brand', 'red', 'amber', 'green', 'blue', 'violet')
CANVAS = '#E9E8E4'
SCRIM = '#00000073'
REMAP = {'#E9E8E4': '#0A0B0D'}
SHADOWS = {
    'sm': [dict(color='#0000001A', x=0, y=1, blur=2)],
    'md': [dict(color='#00000040', x=0, y=12, blur=32, spread=-6), dict(color='#0000001F', x=0, y=1, blur=3)],
}
LABELS = {'cancel': 'Cancelar', 'save': 'Salvar', 'close': 'Fechar'}
