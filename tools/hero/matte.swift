import Foundation
import Vision
import CoreImage
import AppKit
let a = CommandLine.arguments
let ci = CIImage(contentsOf: URL(fileURLWithPath: a[1]))!
let h = VNImageRequestHandler(ciImage: ci)
let r = VNGenerateForegroundInstanceMaskRequest()
try h.perform([r])
guard let o = r.results?.first else { print("no result"); exit(1) }
print("instances", o.allInstances.count)
let ctx = CIContext()
for i in o.allInstances {
  let buf = try o.generateScaledMaskForImage(forInstances: IndexSet(integer: i), from: h)
  let m = CIImage(cvPixelBuffer: buf)
  let url = URL(fileURLWithPath: a[2] + "-\(i).png")
  try ctx.writePNGRepresentation(of: m, to: url, format: .L8, colorSpace: CGColorSpace(name: CGColorSpace.linearGray)!)
}
