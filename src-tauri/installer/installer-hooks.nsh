!macro NSIS_HOOK_POSTINSTALL
  ExecShell "open" "https://github.com/zzdmdhh/WBTool"
!macroend

!macro NSIS_HOOK_PREFINISHPAGE
  !undef MUI_FINISHPAGE_TITLE
  !undef MUI_FINISHPAGE_TEXT
  !define MUI_FINISHPAGE_TITLE "WBTool 安装完成"
  !define MUI_FINISHPAGE_TEXT "欢迎使用 WBTool！$\r$\n此项目持续开发中。$\r$\n项目官网：https://wbtool.292529.xyz/"
!macroend
