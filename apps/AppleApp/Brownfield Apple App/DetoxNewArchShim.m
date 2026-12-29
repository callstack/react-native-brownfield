// Temporary E2E workaround for wix/Detox#5004 (React Native 0.89).
//
// Detox decides whether the app runs the New Architecture by calling
// -[RCTAppDelegate newArchEnabled]. React Native 0.89 removed that method, so Detox picks its
// legacy timer support and the app crashes on launch. This category puts the method back and
// returns YES: React Native 0.82 and newer only run the New Architecture.
//
// It has to be a compiled Objective-C category. Detox runs the check while its injected
// frameworks load (DetoxSync +load and constructors), before any app code runs, while categories
// are attached when the image is loaded. Detox calls the method with self == NULL, so it must not
// use self.
//
// Remove once Detox ships a fix for wix/Detox#5004.
#if DEBUG
#import <UIKit/UIKit.h>

@interface RCTAppDelegate : UIResponder
@end

@implementation RCTAppDelegate (BrownfieldDetoxNewArchShim)

- (BOOL)newArchEnabled
{
  return YES;
}

@end
#endif
