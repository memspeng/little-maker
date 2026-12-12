from meadow import animal, scatter, pressed, touching

# 出场设置
player = animal("狐狸", 320, 192)
speed = 5
stars = scatter(5)
seconds = 45
score = 0


# 每秒调用约 30 次
def update():
    global score

    if pressed("right"):
        player.x += speed
    if pressed("left"):
        player.x -= speed
    if pressed("up"):
        player.y -= speed
    if pressed("down"):
        player.y += speed

    for star in stars:
        if touching(player, star, 30):
            score += 10
            star.move()


# 倒计时结束时显示
def finish():
    return "星星装满口袋啦！"
