# vultr



require: libsodium

> 旧实例的账户标识、连接参数、安装日志和订阅信息已移除。

测速：http://ping.chinaz.com/hnd-jp-ping.vultr.com




# v2ray



```
wget -N --no-check-certificate -q -O install.sh "https://raw.githubusercontent.com/wulabing/V2Ray_ws-tls_bash_onekey/master/install.sh" && chmod +x install.sh && bash install.sh
```




# centos8 install ssr 

使用如下脚本即可

```
dnf install gcc -y # gcc
yum install make -y # make
wget https://download.libsodium.org/libsodium/releases/libsodium-1.0.18-stable.tar.gz
tar -zxf libsodium-1.0.18-stable.tar.gz # libsodium
cd libsodium-stable
./configure --prefix=/usr
make && make check
sudo make install
sudo ldconfig
cd ..
dnf install python2 -y # python2
alternatives --set python /usr/bin/python2

yum -y install git # git
git clone -b master https://github.com/flyzy2005/ss-fly
# 已移除含密码和端口的实例初始化命令

firewall-cmd --zone=public --permanent --add-port "$SERVICE_PORT/tcp"
firewall-cmd --reload
firewall-cmd --list-all
```



## gcc

```
dnf install gcc
```

## libsodium

```
wget https://download.libsodium.org/libsodium/releases/libsodium-1.0.18-stable.tar.gz
tar -zxf libsodium-1.0.18-stable.tar.gz
cd libsodium-stable
./configure --prefix=/usr
make && make check
sudo make install
sudo ldconfig

yum install make -y
```

## python2

dnf install python2

alternatives --set python /usr/bin/python2

# git

yum -y install git

git **clone** -b master https:*//github.com/flyzy2005/ss-fly*

# 已移除含密码和端口的实例初始化命令

# firewall

open

```
firewall-cmd --zone=public --permanent --add-port "$SERVICE_PORT/tcp"
firewall-cmd --reload
firewall-cmd --list-all
```



vultr服务重新配置教程：

1 创建新的实例主机：https://xxvps.xyz/219.html




脚本中的ip和password要修改为新创建实例的ip和密码，

脚本最终的输出ss:xxxx即为客户端所需要的链接秘钥

3 销毁旧的实例实例主机：https://www.vultrblog.com/vultr-delete-vps/.html（不然它还要继续计费）

