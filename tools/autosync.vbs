' Starts tools/autosync.mjs with no window (used by the "TheLastTenant AutoSync" scheduled task at logon).
Set sh = CreateObject("WScript.Shell")
here = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = here & "\.."
sh.Environment("Process")("PATH") = "C:\Program Files\Git\cmd;" & sh.Environment("Process")("PATH")
sh.Run """D:\Downloads\Downloaded Programs\node.exe"" """ & here & "\autosync.mjs""", 0, False
