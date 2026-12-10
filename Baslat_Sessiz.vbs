' Web Stream Deck - Arka Planda Sessiz Baslatici
' Konsol penceresi olmadan arka planda calistirir.

Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = scriptDir

' 1. StreamDeck.exe varsa (Python gerekmeden) calistir
If fso.FileExists(scriptDir & "\StreamDeck.exe") Then
    WshShell.Run """" & scriptDir & "\StreamDeck.exe""", 0, False
ElseIf fso.FileExists(scriptDir & "\dist\StreamDeck\StreamDeck.exe") Then
    WshShell.Run """" & scriptDir & "\dist\StreamDeck\StreamDeck.exe""", 0, False
Else
    ' 2. Python ile calistir
    WshShell.Run "python """ & scriptDir & "\server.py""", 0, False
End If
