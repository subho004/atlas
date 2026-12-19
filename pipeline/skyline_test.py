import unittest
from skyline import skyline


class ReflectionTests(unittest.TestCase):
    def test_height_registration_and_orientation(self):
        data={"ground":[[2]*129]*129,"buildings":[{"ring":[(-10,10),(-4,10),(-4,4),(-10,4)],"height":12,"id":"a"}]}
        image=skyline(data,[(8,-6)],bytes([120,50]),32)
        self.assertEqual(image.getpixel((13,13))[:2],(92,255))
        self.assertEqual(image.getpixel((20,19))[:2],(80,96))
        self.assertEqual(image.getpixel((0,0)),(0,0,0))


if __name__=="__main__":
    unittest.main()
