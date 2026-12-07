// rec <out.mov> <seconds>: record the connected iPhone's screen (as QuickTime does) to a .mov
import AVFoundation
import CoreMediaIO
var prop = CMIOObjectPropertyAddress(mSelector: CMIOObjectPropertySelector(kCMIOHardwarePropertyAllowScreenCaptureDevices), mScope: CMIOObjectPropertyScope(kCMIOObjectPropertyScopeGlobal), mElement: CMIOObjectPropertyElement(kCMIOObjectPropertyElementMain))
var allow: UInt32 = 1
CMIOObjectSetPropertyData(CMIOObjectID(kCMIOObjectSystemObject), &prop, 0, nil, UInt32(MemoryLayout<UInt32>.size), &allow)
let out = URL(fileURLWithPath: CommandLine.arguments[1]); let secs = Double(CommandLine.arguments[2]) ?? 5
var dev: AVCaptureDevice?
for _ in 0..<8 {
  dev = AVCaptureDevice.DiscoverySession(deviceTypes: [.external], mediaType: .muxed, position: .unspecified).devices.first { $0.modelID == "iOS Device" }
  if dev != nil { break }; RunLoop.current.run(until: Date().addingTimeInterval(1))
}
guard let d = dev else { print("no iPhone screen device"); exit(1) }
let s = AVCaptureSession(); s.addInput(try! AVCaptureDeviceInput(device: d))
let o = AVCaptureMovieFileOutput(); s.addOutput(o); s.startRunning()
RunLoop.current.run(until: Date().addingTimeInterval(1.5))
final class D: NSObject, AVCaptureFileOutputRecordingDelegate { var done = false
  func fileOutput(_ o: AVCaptureFileOutput, didFinishRecordingTo u: URL, from c: [AVCaptureConnection], error: Error?) { if let e = error { print("err", e) }; done = true } }
let del = D(); try? FileManager.default.removeItem(at: out)
o.startRecording(to: out, recordingDelegate: del); print("REC", secs, "s ->", out.path)
RunLoop.current.run(until: Date().addingTimeInterval(secs)); o.stopRecording()
while !del.done { RunLoop.current.run(until: Date().addingTimeInterval(0.1)) }
s.stopRunning(); print("saved")
