"""Expose PyMySQL sous l'interface MySQLdb attendue par Django."""

import pymysql

pymysql.install_as_MySQLdb()
