"""Local teaching API for the Little Maker worker."""
import json
import math
import random
from types import SimpleNamespace

_keys = set()
_player = None
_stars = []


def animal(name, x, y):
    global _player
    if name not in ("狐狸", "兔子", "小猫"):
        raise ValueError('角色名可以填 "狐狸"、"兔子" 或 "小猫"')
    _player = SimpleNamespace(name=name, x=x, y=y)
    return _player


def _number(value, label, low, high):
    if not isinstance(value, (int, float)) or not low <= value <= high:
        raise ValueError(f"{label} 请填 {low} 到 {high} 之间的数字")
    return value


def touching(a, b, radius):
    return math.hypot(a.x - b.x, a.y - b.y) <= radius


class Star:
    def move(self):
        # Bound the search even if the child chooses a crowded layout.
        for _ in range(80):
            self.x, self.y = random.randint(52, 588), random.randint(55, 329)
            if _player and touching(self, _player, 82):
                continue
            if all(s is self or not touching(self, s, 64) for s in _stars):
                break


def scatter(count):
    if type(count) is not int or not 1 <= count <= 15:
        raise ValueError("星星数量请填 1 到 15 的整数")
    _stars.clear()
    for _ in range(count):
        star = Star()
        star.move()
        _stars.append(star)
    return _stars


def pressed(direction):
    return direction in _keys


def _frame(game, keys, steps, elapsed):
    global _keys
    _keys = set(keys.split())
    p = game["player"]
    duration = _number(game["seconds"], "游戏时间", 1, 300)
    stars = game["stars"]
    if not isinstance(stars, list) or len(stars) > 30:
        raise ValueError("请用 scatter 创建一组星星")
    if not callable(game.get("update")) or not callable(game.get("finish")):
        raise ValueError("请保留 update() 和 finish() 两个函数")
    for _ in range(steps):
        game["update"]()
        p.x = max(32, min(608, p.x))
        p.y = max(36, min(348, p.y))
    remaining = max(0, math.ceil(duration - elapsed))
    return json.dumps(dict(
        name=p.name, x=_number(p.x, "横坐标 x", 32, 608),
        y=_number(p.y, "纵坐标 y", 36, 348),
        stars=[[_number(s.x, "星星 x", 0, 640), _number(s.y, "星星 y", 0, 384)] for s in stars],
        score=_number(game["score"], "分数", -9999999, 9999999),
        remaining=remaining, message=str(game["finish"]())[:60] if remaining == 0 else ""
    ), allow_nan=False)
