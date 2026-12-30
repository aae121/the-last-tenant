' Starts the game launcher without a console window. The desktop shortcut points here.
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = here
sh.Run "node """ & here & "\play.mjs""", 0, False
