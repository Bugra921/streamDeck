using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

namespace AudioSwitcher
{
    public enum DataFlow
    {
        Render = 0,
        Capture = 1,
        All = 2,
    }

    [Flags]
    public enum DeviceState : uint
    {
        Active = 0x00000001,
        Disabled = 0x00000002,
        NotPresent = 0x00000004,
        Unplugged = 0x00000008,
        All = Active | Disabled | NotPresent | Unplugged
    }

    public enum Role : uint
    {
        Console = 0,
        Multimedia = 1,
        Communications = 2,
    }

    [ComImport]
    [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    internal class MMDeviceEnumeratorComObject { }

    [ComImport]
    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDeviceEnumerator
    {
        [PreserveSig]
        int EnumAudioEndpoints(DataFlow dataFlow, DeviceState dwState, out IMMDeviceCollection ppDevices);

        [PreserveSig]
        int GetDefaultAudioEndpoint(DataFlow dataFlow, Role role, out IMMDevice ppEndpoint);

        [PreserveSig]
        int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string pwstrId, out IMMDevice ppDevice);
    }

    [ComImport]
    [Guid("0BD7A1BE-7A1a-44DB-8397-CC5392387B5E")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDeviceCollection
    {
        [PreserveSig]
        int GetCount(out uint pcDevices);

        [PreserveSig]
        int Item(uint nDevice, out IMMDevice ppDevice);
    }

    [ComImport]
    [Guid("D666063F-1587-4E43-81F1-B948E807363F")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDevice
    {
        [PreserveSig]
        int Activate(ref Guid riid, uint dwClsCtx, IntPtr pActivationParams, out IntPtr ppInterface);

        [PreserveSig]
        int OpenPropertyStore(uint stgmAccess, out IPropertyStore ppProperties);

        [PreserveSig]
        int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);

        [PreserveSig]
        int GetState(out uint pdwState);
    }

    [ComImport]
    [Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IPropertyStore
    {
        [PreserveSig]
        int GetCount(out uint cProps);

        [PreserveSig]
        int GetAt(uint iProp, out PROPERTYKEY pkey);

        [PreserveSig]
        int GetValue(ref PROPERTYKEY pkey, out PROPVARIANT pv);
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct PROPERTYKEY
    {
        public Guid fmtid;
        public uint pid;
    }

    [StructLayout(LayoutKind.Explicit)]
    public struct PROPVARIANT
    {
        [FieldOffset(0)] public ushort vt;
        [FieldOffset(8)] public IntPtr pwszVal;
    }

    [ComImport]
    [Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9")]
    internal class CPolicyConfigClient { }

    [ComImport]
    [Guid("F8679F50-850A-41CF-9C72-430F290290C8")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IPolicyConfig
    {
        [PreserveSig] int GetMixFormat();
        [PreserveSig] int GetDeviceFormat();
        [PreserveSig] int ResetDeviceFormat();
        [PreserveSig] int SetDeviceFormat();
        [PreserveSig] int GetProcessingPeriod();
        [PreserveSig] int SetProcessingPeriod();
        [PreserveSig] int GetShareMode();
        [PreserveSig] int SetShareMode();
        [PreserveSig] int GetPropertyValue();
        [PreserveSig] int SetPropertyValue();

        [PreserveSig]
        int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string wszDeviceId, Role eRole);

        [PreserveSig] int SetEndpointVisibility();
    }

    public class AudioDeviceInfo
    {
        public int Index { get; set; }
        public string Name { get; set; }
        public string Id { get; set; }
        public bool IsDefault { get; set; }
    }

    class Program
    {
        public static PROPERTYKEY PKEY_Device_FriendlyName = new PROPERTYKEY
        {
            fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"),
            pid = 14
        };

        private static string EscapeJson(string s)
        {
            if (s == null) return "";
            return s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", "\\n").Replace("\r", "\\r");
        }

        private static List<AudioDeviceInfo> GetDevices(IMMDeviceEnumerator enumerator, out string currentDefaultId, out string currentDefaultName)
        {
            currentDefaultId = "";
            currentDefaultName = "";

            IMMDevice defDev = null;
            int hrDef = enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia, out defDev);
            if (hrDef == 0 && defDev != null)
            {
                defDev.GetId(out currentDefaultId);
                IPropertyStore defProp = null;
                defDev.OpenPropertyStore(0, out defProp);
                PROPVARIANT defPv;
                PROPERTYKEY k = PKEY_Device_FriendlyName;
                defProp.GetValue(ref k, out defPv);
                currentDefaultName = Marshal.PtrToStringUni(defPv.pwszVal) ?? "";
            }

            var list = new List<AudioDeviceInfo>();
            IMMDeviceCollection col = null;
            enumerator.EnumAudioEndpoints(DataFlow.Render, DeviceState.Active, out col);
            if (col == null) return list;

            uint count = 0;
            col.GetCount(out count);

            for (uint i = 0; i < count; i++)
            {
                IMMDevice dev = null;
                col.Item(i, out dev);
                if (dev == null) continue;

                string id = "";
                dev.GetId(out id);
                IPropertyStore prop = null;
                dev.OpenPropertyStore(0, out prop);
                PROPVARIANT pv;
                PROPERTYKEY k = PKEY_Device_FriendlyName;
                prop.GetValue(ref k, out pv);
                string name = Marshal.PtrToStringUni(pv.pwszVal) ?? "";

                list.Add(new AudioDeviceInfo
                {
                    Index = (int)i,
                    Id = id,
                    Name = name,
                    IsDefault = !string.IsNullOrEmpty(currentDefaultId) && id.Equals(currentDefaultId, StringComparison.OrdinalIgnoreCase)
                });
            }
            return list;
        }

        private static bool SetDevice(string deviceId)
        {
            try
            {
                IPolicyConfig policy = (IPolicyConfig)new CPolicyConfigClient();
                policy.SetDefaultEndpoint(deviceId, Role.Console);
                policy.SetDefaultEndpoint(deviceId, Role.Multimedia);
                policy.SetDefaultEndpoint(deviceId, Role.Communications);
                return true;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("SetDefaultEndpoint error: " + ex.Message);
                return false;
            }
        }

        private static string NormalizeText(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            var sb = new StringBuilder(s.Length);
            foreach (char c in s)
            {
                char ch = c;
                if (ch == 'ı' || ch == 'İ' || ch == 'I') ch = 'i';
                else if (ch == 'ş' || ch == 'Ş') ch = 's';
                else if (ch == 'ğ' || ch == 'Ğ') ch = 'g';
                else if (ch == 'ü' || ch == 'Ü') ch = 'u';
                else if (ch == 'ö' || ch == 'Ö') ch = 'o';
                else if (ch == 'ç' || ch == 'Ç') ch = 'c';
                else ch = char.ToLowerInvariant(ch);

                if (char.IsLetterOrDigit(ch))
                    sb.Append(ch);
            }
            return sb.ToString();
        }

        private static AudioDeviceInfo FindDevice(List<AudioDeviceInfo> list, string query)
        {
            if (string.IsNullOrEmpty(query)) return null;
            query = query.Trim();

            // 1. Exact ID
            foreach (var d in list)
            {
                if (d.Id.Equals(query, StringComparison.OrdinalIgnoreCase)) return d;
            }

            // 2. Numerical Index (only if entire query is integer)
            int idx;
            if (int.TryParse(query, out idx) && idx >= 0 && idx < list.Count)
            {
                return list[idx];
            }

            // 3. Exact Name
            foreach (var d in list)
            {
                if (d.Name.Equals(query, StringComparison.OrdinalIgnoreCase)) return d;
            }

            // 4. Name contains query
            foreach (var d in list)
            {
                if (d.Name.IndexOf(query, StringComparison.OrdinalIgnoreCase) >= 0) return d;
            }

            // 5. Query contains name
            foreach (var d in list)
            {
                if (query.IndexOf(d.Name, StringComparison.OrdinalIgnoreCase) >= 0) return d;
            }

            // 6. Normalized alphanumeric match (handles Turkish characters, accents, symbols)
            string normQ = NormalizeText(query);
            if (!string.IsNullOrEmpty(normQ))
            {
                foreach (var d in list)
                {
                    string normName = NormalizeText(d.Name);
                    if (normName.Contains(normQ) || normQ.Contains(normName)) return d;
                }
            }

            return null;
        }

        static void Main(string[] args)
        {
            Console.OutputEncoding = Encoding.UTF8;

            try
            {
                IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
                string defId = "";
                string defName = "";
                var devices = GetDevices(enumerator, out defId, out defName);

                string cmd = (args.Length > 0) ? args[0].ToLowerInvariant() : "list";

                if (cmd == "list")
                {
                    var sb = new StringBuilder();
                    sb.Append("[");
                    for (int i = 0; i < devices.Count; i++)
                    {
                        var d = devices[i];
                        sb.Append("{");
                        sb.AppendFormat("\"index\":{0},\"name\":\"{1}\",\"id\":\"{2}\",\"isDefault\":{3}",
                            d.Index, EscapeJson(d.Name), EscapeJson(d.Id), d.IsDefault ? "true" : "false");
                        sb.Append("}");
                        if (i < devices.Count - 1) sb.Append(",");
                    }
                    sb.Append("]");
                    Console.WriteLine(sb.ToString());
                }
                else if (cmd == "get")
                {
                    Console.WriteLine(string.Format("{{\"name\":\"{0}\",\"id\":\"{1}\"}}", EscapeJson(defName), EscapeJson(defId)));
                }
                else if (cmd == "set")
                {
                    string target = (args.Length > 1) ? args[1] : "";
                    var match = FindDevice(devices, target);
                    if (match != null)
                    {
                        bool ok = SetDevice(match.Id);
                        Console.WriteLine(string.Format("{{\"success\":{0},\"name\":\"{1}\",\"id\":\"{2}\"}}",
                            ok ? "true" : "false", EscapeJson(match.Name), EscapeJson(match.Id)));
                    }
                    else
                    {
                        Console.WriteLine(string.Format("{{\"success\":false,\"error\":\"Device not found: {0}\"}}", EscapeJson(target)));
                    }
                }
                else if (cmd == "toggle")
                {
                    string dev1Query = (args.Length > 1) ? args[1] : "";
                    string dev2Query = (args.Length > 2) ? args[2] : "";

                    AudioDeviceInfo dev1 = FindDevice(devices, dev1Query);
                    AudioDeviceInfo dev2 = FindDevice(devices, dev2Query);

                    // If not provided or not found, fallback to top two devices
                    if (dev1 == null && devices.Count > 0) dev1 = devices[0];
                    if (dev2 == null && devices.Count > 1) dev2 = (dev1 != devices[1]) ? devices[1] : devices[0];

                    if (dev1 == null)
                    {
                        Console.WriteLine("{\"success\":false,\"error\":\"No playback devices available\"}");
                        return;
                    }

                    if (dev2 == null)
                    {
                        // Only 1 device exists
                        SetDevice(dev1.Id);
                        Console.WriteLine(string.Format("{{\"success\":true,\"name\":\"{0}\",\"id\":\"{1}\"}}", EscapeJson(dev1.Name), EscapeJson(dev1.Id)));
                        return;
                    }

                    // If currently default is dev1, switch to dev2; otherwise switch to dev1
                    AudioDeviceInfo targetDev;
                    if (dev1.IsDefault)
                    {
                        targetDev = dev2;
                    }
                    else if (dev2.IsDefault)
                    {
                        targetDev = dev1;
                    }
                    else
                    {
                        // Current default is neither, check which name is closer or default to dev1
                        if (!string.IsNullOrEmpty(defName) && dev1Query != "" && defName.IndexOf(dev1Query, StringComparison.OrdinalIgnoreCase) >= 0)
                            targetDev = dev2;
                        else
                            targetDev = dev1;
                    }

                    bool ok = SetDevice(targetDev.Id);
                    Console.WriteLine(string.Format("{{\"success\":{0},\"name\":\"{1}\",\"id\":\"{2}\",\"previousName\":\"{3}\"}}",
                        ok ? "true" : "false", EscapeJson(targetDev.Name), EscapeJson(targetDev.Id), EscapeJson(defName)));
                }
                else if (cmd == "next")
                {
                    if (devices.Count == 0)
                    {
                        Console.WriteLine("{\"success\":false,\"error\":\"No devices found\"}");
                        return;
                    }

                    int currentIdx = -1;
                    for (int i = 0; i < devices.Count; i++)
                    {
                        if (devices[i].IsDefault) { currentIdx = i; break; }
                    }

                    int nextIdx = (currentIdx + 1) % devices.Count;
                    var nextDev = devices[nextIdx];
                    bool ok = SetDevice(nextDev.Id);
                    Console.WriteLine(string.Format("{{\"success\":{0},\"name\":\"{1}\",\"id\":\"{2}\",\"previousName\":\"{3}\"}}",
                        ok ? "true" : "false", EscapeJson(nextDev.Name), EscapeJson(nextDev.Id), EscapeJson(defName)));
                }
                else
                {
                    Console.WriteLine("{\"error\":\"Unknown command. Supported: list, get, set, toggle, next\"}");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(string.Format("{{\"success\":false,\"error\":\"{0}\"}}", EscapeJson(ex.Message)));
            }
        }
    }
}
