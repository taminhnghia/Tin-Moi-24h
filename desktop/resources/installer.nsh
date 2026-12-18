; Custom NSIS hooks for TinMoi24 Windows Installer
; Ensures crisp multi-resolution icon registration on Desktop shortcut, Start Menu, and Taskbar pinning

!macro customInstall
  ; Refresh Windows Shell Icon Cache immediately so Desktop shortcut & Taskbar pin show crisp TinMoi24 icon
  System::Call 'shell32.dll::SHChangeNotify(i, i, i, i) v (0x08000000, 0, 0, 0)'
!macroend

!macro customUnInstall
  System::Call 'shell32.dll::SHChangeNotify(i, i, i, i) v (0x08000000, 0, 0, 0)'
!macroend
